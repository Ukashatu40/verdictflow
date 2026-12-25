# Rule catalogue (generated)

Generated from configs/rules/catalogue/ by tools/rules/generate_rule_docs.py. Do not edit by hand. The design is in [rule-engine-design.md](rule-engine-design.md).

29 rules, rule set 2026-12-28.1. Rules run in priority order, lowest number first. Thresholds are starting values (ASSUMED unless they come from the requirements) and are tuned by simulation.

| Order | Rule | Name | Severity | Triggers when | Actions | Mode |
|---:|---|---|---|---|---|---|
| 10 | WL-001 | Card confirmed as compromised | critical | reference.card_status = CONFIRMED | **block**, notify PUSH | active, short-circuit |
| 20 | GEO-002 | ATM withdrawals in more than 2 countries within 60 minutes | critical | atm_distinct_countries_60m > 2 | **block**, notify PAGERDUTY | active, short-circuit |
| 30 | WL-002 | Exposed card, listed merchant or listed IP address | high | reference.card_status = EXPOSED OR reference.merchant_listed = true OR reference.ip_listed = true | score +300, step-up OTP | active |
| 100 | VEL-001 | More than 5 transactions in 10 minutes | high | txn_count_10m > 5 | score +250, flag | active |
| 110 | VEL-002 | More than 4 merchants in 30 minutes | medium | distinct_merchants_30m > 4 | score +180 | active |
| 120 | VEL-003 | More than 10,000,000 naira in 24 hours | high | amount_sum_24h > 10,000,000 AND card.product_type not in CORPORATE, BUSINESS | score +220, step-up OTP | active |
| 130 | VEL-004 | More than 3 cards or accounts on one device in an hour | high | device_distinct_cards_60m > 3 | score +300, flag | active |
| 140 | VEL-005 | Card enumeration at a merchant | critical | transaction.amount ≤ 1,000 AND merchant_low_value_cards_10m > 30 | score +600, step-up OTP, notify SLACK | active |
| 200 | AMT-001 | Domestic transaction above 5,000,000 naira | medium | card.is_international = false AND transaction.amount > 5,000,000 | score +200, step-up OTP | active |
| 210 | AMT-002 | International transaction above 1,000,000 naira | high | card.is_international = true AND transaction.amount > 1,000,000 | score +250, step-up OTP | active |
| 220 | AMT-003 | Amount far above the cardholder's average | high | derived.amount_zscore_90d > 5 AND transaction.amount ≥ 50,000 | score +250 | active |
| 300 | GEO-001 | Impossible travel between card-present transactions | high | derived.implied_speed_kmh > 1,000 | score +500, flag | active |
| 310 | GEO-003 | First transaction in a high-risk country | high | feature.is_new_country = true AND transaction.merchant_country ≠ profile.home_country AND reference.merchant_country_risk ≥ 80 | score +300, step-up OTP | active |
| 400 | MCC-001 | First use of a high-risk merchant category | medium | transaction.mcc in 7995, 4829, 6051, 6050 AND feature.is_new_mcc = true | score +200, step-up OTP | active |
| 410 | MCC-002 | Young card moving money to cash-like merchants | high | profile.card_age_days < 120 AND cash_like_sum_24h > 2,000,000 | score +450, flag | active |
| 420 | MCC-003 | Electronics purchase after a card test | high | transaction.mcc in 5732, 5045, 5722 AND transaction.amount ≥ 250,000 AND amount_min_24h ≤ 1,000 | score +400, step-up BIOMETRIC | active |
| 500 | BEH-001 | Large night-time transaction at an unusual hour | medium | derived.local_hour between 0, 5 AND derived.is_unusual_hour = true AND derived.amount_ratio_90d > 3 | score +180 | active |
| 510 | BEH-002 | Sudden online spending on a card used in shops | medium | feature.ecom_share_90d < 0.1 AND ecom_count_24h > 3 | score +200 | shadow |
| 600 | DEV-001 | New device with an unusual amount | high | device.is_new = true AND derived.amount_zscore_90d > 3 | score +270, step-up BIOMETRIC | active |
| 610 | DEV-002 | Suspicious new device hiding its identity | high | rules.DEV-001.triggered = true AND (derived.is_anonymous_ip = true OR device.is_rooted = true OR device.browser matches (?i)headless\|phantomjs\|selenium) | score +250, flag | active |
| 700 | TRF-001 | Transfer shortly after a SIM change | critical | sim.days_since_change < 3 AND transaction.amount > 20,000 | score +450, step-up BIOMETRIC, flag | active |
| 710 | TRF-002 | Unusually large first payment to a beneficiary | high | beneficiary.is_new = true AND transaction.amount ≥ 50,000 AND derived.amount_zscore_90d > 3 | score +260, step-up CHALLENGE, notify IN_APP | active |
| 720 | TRF-003 | Account emptied over USSD at night | high | derived.local_hour between 0, 5 AND ussd_count_60m ≥ 3 | score +400, flag | active |
| 730 | TRF-004 | Young account collects from many payers | high | beneficiary.account_age_days < 90 AND beneficiary_payers_60m > 5 | score +450, flag | active |
| 740 | TRF-005 | Repeated payments just below a limit | medium | near_limit_count_24h ≥ 3 | score +250, flag | active |
| 750 | TRF-006 | USSD above the daily limit | medium | ussd_sum_24h > 100,000 | score +200, step-up CHALLENGE | shadow |
| 800 | AGT-001 | Terminal outside its registered area | high | terminal.meters_from_registered_place > 70 | score +300, flag | active |
| 810 | AGT-002 | Customer above the cash-out limit | medium | cash_out_sum_24h > 100,000 OR cash_out_sum_7d > 500,000 | score +250, flag | active |
| 820 | AGT-003 | Agent above the daily cash-out limit | medium | agent_cash_out_sum_24h > 1,200,000 | score +100, flag | active |

## Why each rule exists

### Velocity

- **VEL-001** (per cardholder): Rapid spending on one card, typical after theft or a successful card test. The threshold is a common starting value.
- **VEL-002** (per cardholder): One card used at many different merchants in a short time, which few genuine shoppers do outside a mall or a fair.
- **VEL-003** (per cardholder): Total spending on one card within a day above the limit. Corporate and business cards are excluded because such totals are normal for them.
- **VEL-004** (per device; channels: ECOMMERCE, MOBILE_WALLET, UPI, BANK_TRANSFER): Several cards or bank accounts used from the same device, a sign of a stolen card list, of rented accounts or of synthetic identities run by one person. A family shares a device, but rarely more than three cards within an hour.
- **VEL-005** (per merchant; channels: ECOMMERCE): More than 30 different cards make payments of up to 1,000 naira at one online merchant within 10 minutes. This is how leaked card numbers are tested. It watches the merchant because attackers spread the test over many IP addresses.

### Amount

- **AMT-001** (per cardholder): Single large domestic transaction. The threshold is a common starting value. Large does not mean fraudulent, so the cardholder is asked to confirm.
- **AMT-002** (per cardholder): Single large transaction at a merchant outside the issuing country. The threshold is a common starting value, applied to the amount converted to naira.
- **AMT-003** (per cardholder): More than 5 standard deviations above the 90 day mean. The 50,000 naira floor stops the rule from firing on small amounts for people whose spending hardly varies.

### Geographic

- **GEO-002** (per cardholder; channels: ATM): Cloned cards used at the same time in several countries, the Cosmos Bank pattern. Nobody can do this with one card, so the transaction is blocked and the on-call team is paged.
- **GEO-001** (per cardholder; channels: POS, ATM, AGENT_POS): The card was physically present in two countries with too little time to travel between them. Only card-present transactions count, because an online purchase says nothing about where the cardholder is. Not a block, since terminals that work offline report late.
- **GEO-003** (per cardholder): The card is used in a country it has not been used in for a year, outside the home country, and the country has a risk score of 80 or more.

### Merchant category

- **MCC-001** (per cardholder): First transaction in a year at a gambling, wire transfer, cryptocurrency or quasi-cash merchant. These categories turn a stolen card into money that cannot be recovered.
- **MCC-002** (per cardholder): More than 2,000,000 naira in 24 hours to cash-like merchants on a card issued less than 120 days ago. Synthetic identities build 90 days of history and then cash out, so the age limit is set above that.
- **MCC-003** (per cardholder; channels: ECOMMERCE, MOBILE_WALLET): A purchase of 250,000 naira or more at an electronics merchant on a card that also had a payment of at most 1,000 naira in the last 24 hours. This is the second half of the attack on leaked cards.

### Watchlist

- **WL-001** (per cardholder): The card is on the list of confirmed compromised cards. Runs first and stops evaluation, because nothing a later rule finds could change the outcome.
- **WL-002** (per network; channels: ECOMMERCE, MOBILE_WALLET, UPI, BANK_TRANSFER): The card was part of a breach but has no confirmed misuse, or the merchant or IP address is on a watchlist. Blocking would lock out up to 12 million cardholders after a large breach, so the cardholder is asked to authenticate.

### Behavioural

- **BEH-001** (per cardholder): Between midnight and 05:59 local time, at an hour this cardholder does not normally use the card, for more than 3 times their average amount. All three are needed, since each alone is common.
- **BEH-002** (per cardholder; channels: ECOMMERCE): Less than 10% of the card's transactions in 90 days were online, and now there are more than 3 online transactions within 24 hours. Matches stolen card details or a taken-over account.

### Device network

- **DEV-001** (per device; channels: ECOMMERCE, MOBILE_WALLET, UPI, BANK_TRANSFER): First use of a device together with an amount more than 3 standard deviations above the cardholder's mean. A new device alone is normal, so it is not enough.
- **DEV-002** (per network; channels: ECOMMERCE, MOBILE_WALLET, UPI, BANK_TRANSFER): Builds on DEV-001 (rule chaining). The new device also hides behind a VPN, proxy or Tor, is rooted, or runs an automated browser.

### Transfer

- **TRF-001** (per cardholder; channels: BANK_TRANSFER, USSD): The SIM card was replaced less than 3 days ago and more than 20,000 naira leaves the account. After a SIM swap the thief receives the codes, so the check must not be a code by SMS. 20,000 naira is the amount from which the CBN framework for USSD of 2018 asks for a second factor (6.10); 3 days is ASSUMED.
- **TRF-002** (per cardholder; channels: BANK_TRANSFER, USSD): The customer never paid this account before, and the amount is at least 50,000 naira and more than 3 standard deviations above the usual. Typical when somebody is talked into a payment. The customer sees a warning before the money leaves. Both limits are ASSUMED.
- **TRF-003** (per cardholder; channels: USSD): A third USSD transfer within an hour between midnight and 05:59. USSD needs no internet and no unlocked phone, so a stolen phone or SIM card is enough together with the PIN. The number is ASSUMED.
- **TRF-004** (per beneficiary; channels: BANK_TRANSFER, USSD): More than 5 people pay the same account within an hour, and that account is less than 90 days old. This is how an account collects the money of a scam before it is passed on. Savings groups and collections for a wedding also have many payers, but rarely a new account. The numbers are ASSUMED.
- **TRF-005** (per cardholder; channels: BANK_TRANSFER, USSD): Three payments of 90,000 to 100,000 naira within a day. Splitting an amount to stay below a limit is a sign of money laundering. The numbers are ASSUMED.
- **TRF-006** (per cardholder; channels: USSD): More than 100,000 naira over USSD within 24 hours. The limit per customer and day is in the CBN framework for USSD of 2018 (6.9); a customer who signed an indemnity may have a higher one. Measured over 24 hours, not per calendar day.

### Agent banking

- **AGT-001** (per terminal; channels: POS, AGENT_POS): The POS terminal is more than 70 metres from its registered place. The radius is in the CBN circular PSS/DIR/PUB/CIR/001/003 of 29 May 2026, enforced from 1 August 2026.
- **AGT-002** (per cardholder; channels: AGENT_POS): More than 100,000 naira in 24 hours or 500,000 naira in 7 days at agents. Both limits are in the CBN guidelines for agent banking of 6 October 2025 (section 11). The customer's bank must enforce them; here they show that a card is being emptied. Measured over 24 hours and 7 days, not per calendar day and week.
- **AGT-003** (per agent; channels: AGENT_POS): One agent pays out more than 1,200,000 naira in 24 hours. The limit is in the CBN guidelines for agent banking of 6 October 2025 (section 11). Points to an agent who cashes out for fraudsters or lends the terminal. The customer is usually not at fault, so the score rises little.

## Windows the rules can use

From configs/features/windows.yaml. A rule with any other window is rejected when it is created.

| Feature | Stream | Aggregate | Of | Window |
|---|---|---|---|---|
| txn_count_1m | card_all | count | transaction.id | 1m |
| txn_count_5m | card_all | count | transaction.id | 5m |
| txn_count_10m | card_all | count | transaction.id | 10m |
| txn_count_30m | card_all | count | transaction.id | 30m |
| txn_count_60m | card_all | count | transaction.id | 60m |
| distinct_merchants_30m | card_all | count_distinct | transaction.merchant_id | 30m |
| distinct_merchants_60m | card_all | count_distinct | transaction.merchant_id | 60m |
| distinct_countries_24h | card_all | count_distinct | transaction.merchant_country | 24h |
| seconds_since_previous | card_all | previous_age_s | transaction.id | 24h |
| amount_sum_1h | card_all | sum | transaction.amount | 1h |
| amount_sum_6h | card_all | sum | transaction.amount | 6h |
| amount_sum_12h | card_all | sum | transaction.amount | 12h |
| amount_sum_24h | card_all | sum | transaction.amount | 24h |
| amount_min_24h | card_all | min | transaction.amount | 24h |
| amount_max_24h | card_all | max | transaction.amount | 24h |
| amount_avg_24h | card_all | avg | transaction.amount | 24h |
| atm_distinct_countries_60m | card_atm | count_distinct | transaction.merchant_country | 60m |
| ecom_count_24h | card_ecommerce | count | transaction.id | 24h |
| cash_like_sum_24h | card_cash_like | sum | transaction.amount | 24h |
| prev_present_country | card_present | previous | transaction.merchant_country | 24h |
| prev_present_age_s | card_present | previous_age_s | transaction.id | 24h |
| device_distinct_cards_60m | device_all | count_distinct | transaction.card | 60m |
| ip_distinct_cards_10m | network_all | count_distinct | transaction.card | 10m |
| terminal_distinct_cards_60m | terminal_all | count_distinct | transaction.card | 60m |
| merchant_low_value_cards_10m | merchant_low_value | count_distinct | transaction.card | 10m |
| transfer_sum_24h | card_transfer | sum | transaction.amount | 24h |
| ussd_count_60m | card_ussd | count | transaction.id | 60m |
| ussd_sum_24h | card_ussd | sum | transaction.amount | 24h |
| cash_out_sum_24h | card_cash_out | sum | transaction.amount | 24h |
| cash_out_sum_7d | card_cash_out | sum | transaction.amount | 7d |
| near_limit_count_24h | card_near_limit | count | transaction.id | 24h |
| beneficiary_payers_60m | beneficiary_all | count_distinct | transaction.card | 60m |
| beneficiary_payers_24h | beneficiary_all | count_distinct | transaction.card | 24h |
| agent_cash_out_sum_24h | agent_cash_out | sum | transaction.amount | 24h |
