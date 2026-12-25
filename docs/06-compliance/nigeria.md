# Nigerian rules used in this project

Read on 2026-12-24 and 2026-12-25. This is a design by engineers and not legal advice. The project has no link with the Central Bank of Nigeria (CBN), NIBSS or any bank, and it does not claim to be compliant. Everybody and every bank in the data is invented.

Every limit is configuration. When a rule changes, a file changes and no code.

## Read in the original

| Topic | What it says | Used in |
|---|---|---|
| [Agent banking guidelines](https://www.cbn.gov.ng/Out/2025/CCD/CIRCULAR%20AND%20GUIDELINES%20FOR%20THE%20OPERATIONS%20OF%20AGENT%20BANKING%20IN%20NIGERIA%20OCTOBER%206%202025.pdf), 6 October 2025, section 11, and [circular on cash-out limits](https://www.cbn.gov.ng/Out/2024/CCD/Circular%20on%20Cash-out%20limits%20for%20Agent%20Banking%20Transactions.pdf), 17 December 2024 | A customer may take out 100,000 naira a day and 500,000 a week at agents. An agent may pay out 1,200,000 a day | AGT-002, AGT-003, window `agent_cash_out` |
| [Location of POS terminals](https://www.cbn.gov.ng/Out/2026/CCD/Revised%20Implementation%20Timeline%20and%20Enforcement%20on%20POS%20GEO-Fencing.pdf), 29 May 2026 | A terminal works within 70 metres of its registered place (10 metres before). Enforced from 1 August 2026 | AGT-001 |
| [USSD framework](https://www.cbn.gov.ng/Out/2018/BPSD/USSD%20Regulatory%20Framework.pdf), 2018 | 100,000 naira a customer and day (6.9). A second factor above 20,000 (6.10), not sent to the customer's phone (6.11). Banks must watch for a changed SIM card (6.12) | TRF-001, TRF-003, the warnings to customers |
| [Data localisation](https://www.cbn.gov.ng/Out/2026/CCD/CIRCULAR%20ON%20INTRODUCTION%20OF%20MARKET%20STRUCTURE%20REQUIREMENTS,%20DATA%20LOCALISATION,%20ULTIMATE%20BENEFICIAL%20OWNERSHIP%20DISCLOSURE,%20AND%20SYSTEMIC%20OVERSIGHT%20MEASURES%20IN%20THE%20NIGERIA%20PAYMENTS%20SYSTEM.pdf), circular of 15 June 2026 | Data of payments made in Nigeria is stored and managed in Nigeria from 1 January 2027 | [ADR-019](../adr/ADR-019-one-cell-per-jurisdiction.md) |
| [Transfer scams](https://www.cbn.gov.ng/Out/2025/CCD/Exposure%20draft%20of%20the%20Guidelines%20for%20Handling%20Authorised%20Push%20Payment%20Fraud.pdf), November 2025. **An exposure draft: no final text was found** | The customer reports within 72 hours. The other bank is told within 30 minutes. The investigation ends within 14 working days, or 16 with the refund when several banks are involved | [deadlines.yaml](../../configs/case-management/deadlines.yaml), shown in the review queue |

## Not read in the original

These come from the press or from law firms. They need a check before anybody relies on them.

| Topic | What is reported | Used in |
|---|---|---|
| New phone in a banking app | 20,000 naira in the first 24 hours, from 1 July 2026 ([BusinessDay](https://businessday.ng/news/article/cbn-caps-new-mobile-banking-transfers-at-n20000-for-24-hours/)) | not used as a limit |
| Automated monitoring of money laundering, CBN, 10 March 2026 | Real-time monitoring, explainable alerts, models validated every year. Banks have 18 months, others 24 | supports the design, no limit taken from it |
| Nigeria Data Protection Act 2023 | Notice of a breach within 72 hours (section 40). Rights when a machine decides alone (section 37) | [data-protection.yaml](../../configs/security/data-protection.yaml) |
| Money Laundering (Prevention and Prohibition) Act 2022 | Records for 5 years (section 8). Suspicious transactions to the NFIU within 24 hours (section 7) | [audit-design.yaml](../../configs/audit/audit-design.yaml), 7 years by choice |

## What the platform refuses

- **BVN and NIN**: no contract has a field for them. A log line that contains one behind the words BVN or NIN is masked.
- **Account numbers**: a transfer carries tokens of the two accounts. Ten digits are refused, because that is what an account number looks like ([ADR-031](../adr/ADR-031-accounts-in-place-of-cards.md)).

## Open

- The thresholds of rules that have no legal source are our own and marked DESIGN or ASSUMED in the rule.
- Public holidays are unknown to the deadlines, which count Monday to Friday.
- The Hausa and Pidgin texts are drafts until a native speaker has approved them.
