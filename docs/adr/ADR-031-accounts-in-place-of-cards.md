# ADR-031: Transfers without a card, and tokens in place of account numbers

Status: Accepted
Related: ADR-018 (identities), ADR-019 (cells). Rules: [nigeria.md](../06-compliance/nigeria.md)

## Context

The platform was built for card payments: every window, graph node and hash starts at a card. In Nigeria most money that fraudsters take moves by bank transfer, USSD or cash from a POS agent (ASSUMED from the topics that the Central Bank regulates; no statistics were evaluated). A transfer has two accounts and often no card at all.

## Decision

1. **Three channels are added** to the contracts: BANK_TRANSFER, USSD and AGENT_POS. Existing fields and numbers do not change, so old producers and consumers go on working.
2. **The payer's account takes the place of the card.** Its keyed hash is stored where the hash of the card stands (`card_number_hash`), so limits per payer, the graph and the audit trail work without a second path. When a transfer is made with a card, the card is used.
3. **The beneficiary is a separate scope.** Rules can count what one account receives from everybody.
4. **The client sends tokens, never account numbers.** A token has 16 to 64 characters and at least one letter. A value of ten digits is refused with INVALID_ARGUMENT. We hash the token again with our own key.
5. **What the bank knows is asked, not sent by the client:** first payment to this beneficiary, age of the beneficiary's account, days since the SIM card changed, distance of a terminal from its registered place. These are lookups. When one is lost, the rules that need it are not evaluated and the decision says so.

## Alternatives considered

- **A new hash field for accounts next to the card.** Cleaner names. Every window, table, graph query and audit entry would need a second branch, and a payer with a card and an account would be counted twice.
- **Accept account numbers and hash them.** A number of ten digits is found from its hash by trying them all if the key leaks. A token does not have this problem, and the client already has one.
- **A second platform for transfers.** The same thief uses the card, the SIM card and the account. The graph has to see them together.

## Consequences

- The name `card_number_hash` is wrong for transfers. It stays because renaming a field breaks readers; the comment in the contract says what it holds.
- A customer who pays with a card and by transfer has two identities in the windows. The graph joins them through the customer and the device.
- Not built: the lookups at a real bank. transaction-ingestion has the port and an adapter that answers "unknown", so in the full system the rules on beneficiary, SIM card and terminal place wait for a bank to connect. The simulator fills in invented answers.
