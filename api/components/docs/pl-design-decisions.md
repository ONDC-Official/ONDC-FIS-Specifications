# Personal Loan 2.3.0: Design Decisions

Personal Loan (PL) on 2.3.0 is rebuilt on the same pattern as Secured Loan (SL) and Business Loan (BL). It carries over the decisions taken for PL in FIS12 2.0.3. The earlier PL design on the 2.3.0 base was switched off in June 2026 and is not used.

Every PL flow and example on this branch must follow the decisions below. A change that breaks one of them should not be merged.

| # | Decision | Where it shows up |
| :- | :------- | :---------------- |
| 1 | No Account Aggregator (AA), no monitoring consent, no multi-offer and no offline+online flow. | No such flow, form, tag or error code exists on the branch. There is no `aa_id` field. |
| 2 | No `SET_LOAN_AMOUNT` form. | The offer comes straight from the personal details the borrower shares in `search`. |
| 3 | The lender sends an unsolicited `on_status` after every `application/html` form. | Single redirection and offline journey examples. |
| 4 | After `on_confirm`, `on_status` carries only state changes. Any new field goes in `on_update`. | EMI payment and servicing examples. |
| 5 | Fulfillment type `ONLINE` for single redirection and `SEMI_ONLINE` for the offline journey. | Single redirection and offline journey examples. |
| 6 | `BANK_ACCOUNT_VERIFICATION` comes before `REPAYMENT`. | Step (stop) chain in `fulfillments[].stops`. |

## Related rules

- Domain and version: every PL message uses `context.domain = ONDC:FIS12:PL` and `context.version = 2.3.0`.
- Neither journey uses `init`, `on_init` or a BAP-sent `confirm`. The lender sends an unsolicited `on_confirm` when the loan is disbursed.
- There is no BAP-sent `status`. The lender pushes every change in an unsolicited `on_status` (or `on_update`), and the Tunnel policy for PL (TECH-1861) does not open `status`.
- A form the lender sends in an `on_<action>` is submitted in the same action (2.3.0). The borrower app submits the personal details form from the catalog in `search`, and the lender sends the offer in `on_search`.
- The borrower accepts the offer in `select`. The `on_select` carries the link to the lender's journey (`SINGLE_REDIRECTION`, or `JOURNEY_OFFLINE` in the offline journey). The borrower app may share the submission id of that form in `select`.
- Fulfillment type `DEDUPE` is used for the dedupe check.
- Every code, step type, method, payment label and category ID used in an example must be listed in the enum file.
