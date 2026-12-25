"""Generate 31 days of synthetic transactions for the rule backtest. Run from the repository root.

Usage: generate_dataset.py [output directory]
Writes transactions.bin (length-delimited EnrichedTransaction), labels.csv (label and daily batch features) and
identities.bin (length-delimited CustomerProfileUpdated: phone, email and home address of every customer).

The same seed always gives the same data. Everything is invented (SIMULATED): the attack patterns are those that the rules
describe, the normal customers include habits that look suspicious (savings groups, wedding collections, a new SIM card
after a lost phone), and one fraud pattern is built to look normal. The rules were written before this generator and
were not tuned to it. Amounts are naira. No bank, agent, account or person exists.
"""
import csv
import datetime as dt
import pathlib
import random
import subprocess
import sys
import tempfile
import zlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "platform/data/out"
SEED, DAYS, CARDS = 270218, 31, 8000
START = dt.datetime(2026, 11, 1, tzinfo=dt.timezone.utc)

stubs = tempfile.mkdtemp()
protos = [str(ROOT / "api-specs/protobuf/fraud" / p) for p in ("common/v1/common.proto", "events/v1/envelope.proto", "events/v1/profile_events.proto")]
subprocess.run([sys.executable, "-m", "grpc_tools.protoc", f"-I{ROOT / 'api-specs/protobuf'}", f"--python_out={stubs}", *protos], check=True)
sys.path.insert(0, stubs)
from fraud.common.v1 import common_pb2 as pb  # noqa: E402
from fraud.events.v1 import profile_events_pb2 as profile_pb  # noqa: E402

rnd = random.Random(SEED)
HOME = {"NG": 1, "GH": 0, "KE": 3}  # hours ahead of UTC
MCCS = ["5411", "5812", "5541", "4111", "5912", "5311", "5732", "4900"]
TOURISM = {"NG": ["GH", "GB", "AE", "ZA"], "GH": ["NG", "GB", "TG", "ZA"], "KE": ["TZ", "UG", "ZA", "AE"]}
BANKS = [f"BANK-{c}" for c in "ABCDEFGH"]  # invented
AGENTS, BUSY_AGENTS = 400, 5
rows = []  # (time, transaction, label, pattern, is_new_country, is_new_mcc, ecom_share)
cards = []
account_age = {}  # account -> days since it was opened


class Card:
    def __init__(self, n):
        self.id = f"card-{n:05d}"
        self.market = rnd.choices(list(HOME), [80, 12, 8])[0]
        self.mean = rnd.lognormvariate(9.4, 0.7)  # naira
        self.spread = rnd.uniform(0.4, 1.1)
        self.ecom = 0.03 if rnd.random() < 0.15 else rnd.uniform(0.1, 0.9)
        self.product = rnd.choices(["CLASSIC", "PLATINUM", "CORPORATE"], [60, 35, 5])[0]
        self.age = rnd.randint(130, 3000) if rnd.random() < 0.93 else rnd.randint(20, 119)
        self.rate = rnd.choice([0.5, 0.8, 1.2, 2.0]) * (3 if self.product == "CORPORATE" else 1)
        self.device = f"dev-{n:05d}"
        self.ip = f"ip-{n:05d}"
        self.account = f"acct-{n:05d}"
        self.transfers = rnd.choice([0.1, 0.3, 0.45, 0.6])  # share of payments that are transfers
        self.cash = rnd.choice([0, 0.05, 0.15])  # share of payments that are cash from an agent
        self.basic_phone = rnd.random() < 0.25  # no internet: transfers go over USSD
        self.sim_age = rnd.randint(60, 3000)
        self.sim_changed = rnd.randrange(DAYS) if rnd.random() < 0.03 else None  # lost phone, new SIM card
        self.payees = []
        account_age[self.account] = rnd.randint(200, 4000) if rnd.random() < 0.9 else rnd.randint(5, 199)
        self.night_owl = rnd.random() < 0.05
        self.vpn = rnd.random() < 0.06
        # The profile describes the past, so it is measured from draws and not copied from the parameters.
        past = [self.amount() for _ in range(60)]
        self.avg = sum(past) / len(past)
        self.sd = (sum((x - self.avg) ** 2 for x in past) / len(past)) ** 0.5
        self.hours = sorted({self.hour() for _ in range(60)})
        self.used_mccs = {"6010", "6012"} | set(rnd.choices(MCCS, k=20)) | ({"7995"} if rnd.random() < 0.04 else set())

    def amount(self):
        return max(100.0, self.mean * rnd.lognormvariate(-self.spread**2 / 2, self.spread))

    def hour(self):
        return int(rnd.gauss(23 if self.night_owl else 15, 3.5)) % 24


def add(card, time, amount, channel, mcc, merchant, country=None, *, label=0, pattern="", device=None, new_device=False, ip=None, anonymous=False, browser="Chrome", terminal=""):
    country = country or card.market
    online = channel in (pb.CHANNEL_ECOMMERCE, pb.CHANNEL_BANK_TRANSFER)
    tx = pb.EnrichedTransaction()
    c = tx.core
    c.transaction_id = f"tx-{len(rows):07d}"
    c.card_number_hash, c.channel, c.market = card.id, channel, card.market
    c.entry_mode = pb.ENTRY_MODE_ONLINE if online else pb.ENTRY_MODE_CHIP
    c.transaction_time.FromDatetime(time)
    c.received_at.CopyFrom(c.transaction_time)
    c.merchant.merchant_id, c.merchant.mcc, c.merchant.country, c.merchant.terminal_id = merchant, mcc, country, terminal
    if online:
        c.device_fingerprint_hash = device or card.device
        tx.device.is_new_device, tx.device.browser, tx.device.fingerprint_match_score = new_device, browser, 0.3 if new_device else 0.97
        tx.ip.ip_hash, tx.ip.country, tx.ip.is_vpn = ip or card.ip, card.market, anonymous or card.vpn
    p = tx.profile
    p.home_country, p.card_age_days = card.market, card.age
    p.avg_amount_90d_minor, p.stddev_amount_90d_minor = int(card.avg * 100), int(card.sd * 100)
    p.usual_hours.extend(card.hours)
    tx.card.product_type, tx.card.issuing_country, tx.card.is_international = card.product, card.market, country != card.market
    tx.base_amount.amount_minor, tx.base_amount.currency = int(amount * 100), "NGN"
    c.amount.CopyFrom(tx.base_amount)
    rows.append((time, tx, label, pattern, country != card.market, mcc not in card.used_mccs, round(card.ecom, 3)))


def transfer(card, time, amount, to, *, ussd=None, new=False, sim_days=None, label=0, pattern="", **where):
    """Money from the account of this customer to another account."""
    ussd = card.basic_phone if ussd is None else ussd
    add(card, time, amount, pb.CHANNEL_USSD if ussd else pb.CHANNEL_BANK_TRANSFER, "6012", BANKS[hash_of(to) % len(BANKS)], label=label, pattern=pattern, **where)
    tx = rows[-1][1]
    tx.core.transfer.payer_account_hash, tx.core.transfer.beneficiary_account_hash = card.account, to
    tx.core.transfer.beneficiary_bank = tx.core.merchant.merchant_id
    tx.beneficiary.is_new, tx.beneficiary.account_age_days = new, account_age[to]
    day = (time - START).days
    changed = card.sim_changed is not None and day >= card.sim_changed
    tx.sim.days_since_change = sim_days if sim_days is not None else day - card.sim_changed if changed else card.sim_age + day


def cash_out(card, time, amount, agent, meters, *, label=0, pattern=""):
    add(card, time, amount, pb.CHANNEL_AGENT_POS, "6010", f"agent-{agent:04d}", label=label, pattern=pattern, terminal=f"agent-pos-{agent:04d}")
    rows[-1][1].core.agent.agent_id = f"agent-{agent:04d}"
    rows[-1][1].terminal.meters_from_registered_place = int(meters)


def shops(card):
    return sorted(card.used_mccs - {"6010", "6012"})  # transfers and cash are no purchases


def hash_of(text):
    return zlib.crc32(text.encode())


def usual_meters():
    """Most terminals stay in the shop. A few agents work at the market around the corner."""
    return abs(rnd.gauss(0, 18)) if rnd.random() < 0.99 else rnd.uniform(80, 400)


def local(card, day, hour):
    return START + dt.timedelta(days=day, hours=(hour - HOME[card.market]) % 24, seconds=rnd.randrange(3600))


def ordinary(card, day, country=None):
    kind = rnd.random()
    if kind < card.transfers:
        time, amount = local(card, day, card.hour()), card.amount() * rnd.uniform(0.6, 2.5)
        if not card.payees or rnd.random() < 0.08:
            other = rnd.choice(cards)
            if other is not card:
                transfer(card, time, amount, other.account, new=True, new_device=not card.basic_phone and rnd.random() < 0.006)
                card.payees.append(other.account)
            return
        transfer(card, time, amount, rnd.choice(card.payees))
        return
    if kind < card.transfers + card.cash:
        agent = rnd.randrange(BUSY_AGENTS) if rnd.random() < 0.1 else rnd.randrange(AGENTS)
        cash_out(card, local(card, day, card.hour()), min(100_000, round(rnd.lognormvariate(9.2, 0.7), -2) + 100), agent, usual_meters())
        return
    online = rnd.random() < card.ecom
    mcc = rnd.choice(shops(card)) if rnd.random() < 0.97 else rnd.choice(["7995", "4829", "6051", *MCCS])
    amount = card.amount() * (rnd.uniform(3, 9) if rnd.random() < 0.004 else 1)  # a planned large purchase now and then
    new_phone = online and rnd.random() < 0.006
    shared = online and int(card.id[-5:]) % 40 < 3  # families of three share a device
    add(card, local(card, day, card.hour()), amount, pb.CHANNEL_ECOMMERCE if online else rnd.choices([pb.CHANNEL_POS, pb.CHANNEL_ATM], [9, 1])[0], mcc,
        f"m-{rnd.randrange(900):04d}", None if online else country, new_device=new_phone, device=f"family-{int(card.id[-5:]) // 40}" if shared else None)


cards = [Card(n) for n in range(CARDS)]
for card in cards:
    trip = (rnd.randrange(DAYS - 4), rnd.choice(TOURISM[card.market])) if rnd.random() < 0.06 else None
    for day in range(DAYS):
        abroad = trip[1] if trip and trip[0] <= day < trip[0] + 4 else None
        for _ in range(min(12, int(rnd.expovariate(1 / card.rate)))):
            ordinary(card, day, abroad)
        if rnd.random() < 0.003:  # a shopping trip: many shops in a short time
            start = local(card, day, 15)
            for i in range(rnd.randint(4, 8)):
                add(card, start + dt.timedelta(minutes=6 * i), card.amount(), pb.CHANNEL_POS, rnd.choice(MCCS), f"mall-{i}")
for group in range(30):  # a savings group (esusu, ajo): everybody pays the collector, who pays the whole pot to one member
    members = rnd.sample(cards, rnd.randint(8, 25))
    share, due = rnd.choice([5000, 10000, 20000]), START + dt.timedelta(days=rnd.randrange(1, DAYS - 1), hours=rnd.uniform(8, 18))
    for member in members[1:]:
        transfer(member, due + dt.timedelta(minutes=rnd.uniform(0, 90)), share, members[0].account)
    transfer(members[0], due + dt.timedelta(minutes=rnd.uniform(100, 400)), share * (len(members) - 1), members[1].account)
for party in range(15):  # guests of a wedding send money to a couple they never paid before
    guests = rnd.sample(cards, rnd.randint(15, 40))
    start = START + dt.timedelta(days=rnd.randrange(1, DAYS - 1), hours=rnd.uniform(10, 16))
    for guest in guests[1:]:
        transfer(guest, start + dt.timedelta(minutes=rnd.uniform(0, 240)), rnd.choice([5000, 10000, 20000, 50000]), guests[0].account, new=True)
for day in range(0, DAYS, 7):  # a small-ticket merchant (songs, fares) that many people use at the same time
    start = START + dt.timedelta(days=day, hours=12)
    for card in rnd.sample(cards, 60):
        add(card, start + dt.timedelta(seconds=rnd.randrange(1500)), rnd.uniform(200, 990), pb.CHANNEL_ECOMMERCE, "5815", "m-songs")


def fraud_time():
    return START + dt.timedelta(days=rnd.uniform(1.2, DAYS - 1))


def victims(n):
    return rnd.sample(cards, n)


for wave in range(3):  # leaked cards: tested at one merchant, then used for electronics
    start, shop = fraud_time(), f"m-test-{wave}"
    for i, card in enumerate(victims(120)):
        tested = start + dt.timedelta(seconds=i * rnd.uniform(3, 6))
        add(card, tested, rnd.uniform(10, 100), pb.CHANNEL_ECOMMERCE, "5999", shop, label=1, pattern="card_testing", device=f"bot-{wave}-{i % 60}", new_device=True, ip=f"bot-ip-{wave}-{i % 80}", browser="HeadlessChrome/140")
        if rnd.random() < 0.35:
            add(card, tested + dt.timedelta(hours=rnd.uniform(1, 20)), rnd.uniform(150000, 900000), pb.CHANNEL_ECOMMERCE, "5732", f"m-{rnd.randrange(900):04d}", label=1, pattern="card_testing_cash_out",
                device=f"thief-{rnd.randrange(40)}", new_device=True, anonymous=rnd.random() < 0.6)
for card in victims(6):  # cloned cards at cash machines in several countries at once
    start = fraud_time()
    for i in range(12):
        add(card, start + dt.timedelta(minutes=3 * i), rnd.uniform(20000, 150000), pb.CHANNEL_ATM, "6011", f"atm-{i}", rnd.choice(["NG", "GB", "US", "ZA", "AE", "NL"]), label=1, pattern="multi_country_atm", terminal=f"atm-{i}")
for card in victims(60):  # cloned card in a shop abroad
    for i in range(rnd.randint(1, 3)):
        add(card, fraud_time() if i == 0 else rows[-1][0] + dt.timedelta(minutes=25), rnd.uniform(50000, 600000), pb.CHANNEL_POS, rnd.choice(["5311", "5732"]), f"m-abroad-{rnd.randrange(50)}", rnd.choice(["US", "GB", "XA", "XB"]), label=1, pattern="cloned_card_abroad")
for card in victims(80):  # account takeover from a new device
    start = fraud_time()
    for i in range(rnd.randint(1, 4)):
        add(card, start + dt.timedelta(minutes=8 * i), card.avg * rnd.uniform(3, 14), pb.CHANNEL_ECOMMERCE, rnd.choice(["5732", "6051", "5311"]), f"m-{rnd.randrange(900):04d}", label=1, pattern="account_takeover",
            device=f"ato-{card.id}", new_device=True, anonymous=rnd.random() < 0.7)
for card in victims(50):  # stolen card, spent quickly
    start = fraud_time()
    for i in range(rnd.randint(5, 14)):
        add(card, start + dt.timedelta(minutes=1.5 * i), card.avg * rnd.uniform(0.8, 4), pb.CHANNEL_POS, rnd.choice(MCCS), f"m-{rnd.randrange(900):04d}", label=1, pattern="stolen_card_spree")
for n in range(25):  # synthetic identity: three months of good behaviour, then cash-out
    card = Card(CARDS + n)
    card.age = rnd.randint(88, 110)
    start = fraud_time()
    for i in range(rnd.randint(3, 6)):
        add(card, start + dt.timedelta(minutes=40 * i), rnd.uniform(400000, 950000), pb.CHANNEL_ECOMMERCE, rnd.choice(["6051", "4829"]), f"m-{rnd.randrange(900):04d}", label=1, pattern="synthetic_identity")
mules = []
for n in range(20):  # rented accounts, opened a few weeks ago
    mule = Card(CARDS + 100 + n)
    mule.age = account_age[mule.account] = rnd.randint(8, 80)
    mule.basic_phone, mule.device = False, f"mule-phone-{n // 4}"  # one person runs four of them
    mules.append(mule)
bosses = [Card(CARDS + 200 + n) for n in range(4)]


def pass_on(mule, amount, time, pattern):
    """The mule keeps a little and sends the rest on within the hour."""
    transfer(mule, time + dt.timedelta(minutes=rnd.uniform(5, 45)), amount * 0.95, rnd.choice(bosses).account, new=False, label=1, pattern=pattern)


for card in victims(90):  # SIM swap: the thief gets the victim's number and codes, then empties the account
    start, over_ussd, phone = fraud_time(), rnd.random() < 0.4, f"swap-{card.id}"
    for i in range(rnd.randint(2, 5)):
        transfer(card, start + dt.timedelta(minutes=7 * i), rnd.uniform(20000, 100000 if over_ussd else 400000), rnd.choice(mules).account, ussd=over_ussd, new=True, sim_days=rnd.randint(0, 1), label=1, pattern="sim_swap",
                 device=phone, new_device=not over_ussd)
for mule in mules:  # a scam: victims are talked into paying, from their own phone and with their own PIN
    start, total = fraud_time(), 0
    paying = victims(rnd.randint(4, 12))
    for card in paying:
        amount = min(1_500_000, card.avg * rnd.uniform(3, 12))
        total += amount
        transfer(card, start + dt.timedelta(minutes=rnd.uniform(0, 100)), amount, mule.account, new=True, label=1, pattern="push_payment_scam")
    for part in range(3):
        pass_on(mule, total / 3, start + dt.timedelta(minutes=100 + 20 * part), "mule_onward")
for card in victims(50):  # a stolen phone and its PIN, over USSD while the owner sleeps
    start = START + dt.timedelta(days=rnd.randrange(1, DAYS - 1), hours=(rnd.uniform(1, 4) - HOME[card.market]) % 24)
    for i in range(rnd.randint(3, 7)):
        transfer(card, start + dt.timedelta(minutes=4 * i), rnd.uniform(8000, 20000), rnd.choice(mules).account, ussd=True, new=True, label=1, pattern="ussd_night_drain")
for card in victims(60):  # stolen cards cashed out by a few dishonest agents, away from where the terminal is registered
    start, agent = fraud_time(), AGENTS + rnd.randrange(6)
    for i in range(rnd.randint(1, 5)):
        cash_out(card, start + dt.timedelta(minutes=5 * i), rnd.uniform(20000, 95000), agent, rnd.uniform(150, 3000) if rnd.random() < 0.8 else usual_meters(), label=1, pattern="agent_cash_out")
for card in victims(30):  # an amount split into payments just below a limit
    start = fraud_time()
    for i in range(rnd.randint(3, 6)):
        transfer(card, start + dt.timedelta(minutes=25 * i), rnd.uniform(90000, 99900), rnd.choice(bosses).account, ussd=False, new=i == 0, label=1, pattern="limit_splitting")
for card in victims(150):  # patient fraud that copies the cardholder. Rules are not expected to find it
    start = fraud_time()
    for i in range(rnd.randint(1, 3)):
        add(card, start + dt.timedelta(hours=5 * i), card.amount(), pb.CHANNEL_ECOMMERCE, rnd.choice(shops(card)), f"m-{rnd.randrange(900):04d}", label=1, pattern="low_and_slow")

rows.sort(key=lambda r: (r[0], r[1].core.transaction_id))

# Who is behind each card, and where goods are sent. This part has its own random numbers and changes no value that
# a rule or a model reads. The fraud patterns share addresses and phones because the requirements say that rings do so. A graph
# that finds them shows that it works, not how often real rings behave like this.
who = random.Random(SEED + 1)
LOCKERS, OFFICES, DROPS = 60, 150, 20  # places that many honest people share, and addresses of fraudsters


def address(ref, country):
    return pb.AddressRef(address_hash=f"addr-{ref}", city="sample", state="sample", country=country, postal_code="000000")


def family(n):
    return f"f{n // 40}" if n % 40 < 3 else f"f{n // 40}b" if n % 40 in (5, 6) and n % 80 < 40 else None  # the second kind shares a home, not a device


identities = []
home = {}
synthetic = sorted({r[1].core.card_number_hash for r in rows if r[3] == "synthetic_identity"})
for card_id, market in sorted({(r[1].core.card_number_hash, r[1].core.market) for r in rows}):
    n = int(card_id[-5:])
    ring = synthetic.index(card_id) // 5 if card_id in synthetic else None  # five rings of five
    f = family(n)
    home[card_id] = f"ring-{ring}" if ring is not None else f"home-{f or n}"
    phone = f"ring-{ring}-{n % 2}" if ring is not None else f"{f}" if f and who.random() < 0.4 else f"{n}"
    event = profile_pb.CustomerProfileUpdated(customer_hash=f"cust-{n:05d}", profile_version=1)
    event.header.occurred_at.FromDatetime(START)
    event.contacts.phones.add(phone_hash=f"phone-{phone}", carrier="sample", country=market)
    event.contacts.emails.add(email_hash=f"mail-{n}", domain="throwaway.example" if ring is not None else "mail.example", disposable=ring is not None)
    event.contacts.home_addresses.append(address(home[card_id], market))
    identities.append(event)
drop_of = {}
for _, tx, label, pattern, *_ in rows:
    core = tx.core
    n = int(core.card_number_hash[-5:])
    tx.profile.customer_hash, tx.profile.account_hash = f"cust-{n:05d}", f"acct-{n:05d}"
    if core.channel != pb.CHANNEL_ECOMMERCE or core.merchant.mcc in ("5815", "6051", "4829") or pattern == "card_testing":
        continue  # nothing is shipped
    if pattern in ("card_testing_cash_out", "account_takeover", "low_and_slow"):
        place = drop_of.setdefault(core.card_number_hash, f"drop-{who.randrange(DROPS)}" if who.random() < 0.6 else f"locker-{who.randrange(LOCKERS)}")
    else:
        place = who.choices([home[core.card_number_hash], f"locker-{n % LOCKERS}", f"office-{n % OFFICES}", f"gift-{who.randrange(10**6)}"], [80, 9, 8, 3])[0]
    core.shipping_address.CopyFrom(address(place, core.market))
OUT.mkdir(parents=True, exist_ok=True)


def varint(n):
    out = bytearray()
    while n > 127:
        out.append(n & 127 | 128)
        n >>= 7
    return bytes(out + bytes([n]))


with open(OUT / "transactions.bin", "wb") as data, open(OUT / "labels.csv", "w", newline="", encoding="utf-8") as labels:
    writer = csv.writer(labels, lineterminator="\n")
    writer.writerow(["transaction_id", "fraud", "pattern", "is_new_country", "is_new_mcc", "ecom_share_90d"])
    for _, tx, label, pattern, new_country, new_mcc, share in rows:
        body = tx.SerializeToString(deterministic=True)
        data.write(varint(len(body)) + body)
        writer.writerow([tx.core.transaction_id, label, pattern, str(new_country).lower(), str(new_mcc).lower(), share])
with open(OUT / "identities.bin", "wb") as data:
    for event in identities:
        body = event.SerializeToString(deterministic=True)
        data.write(varint(len(body)) + body)
fraud = sum(r[2] for r in rows)
print(f"{len(rows)} transactions, {fraud} fraudulent ({fraud / len(rows):.2%}), {len(cards)} cards, {DAYS} days, seed {SEED} -> {OUT}")
