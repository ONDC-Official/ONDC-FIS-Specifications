# Loan Application Statuses

These are the steps of the Personal Loan journey and the statuses the lender reports for them. The Tunnel and the validator check the steps against this list.

The steps are sent as `fulfillments[].stops`, in order, each linked to the step before it by `parent_stop_id`:

- The **step** is the stop `type`.
- The **status** is the stop `instructions.code`.
- The **method** the lender used for the step (for example video KYC or e-mandate) is the stop `instructions.name`. A step that has no method carries its display name instead (`Personal Information`, `Loan Offer`, `Single Redirection`, `Journey Offline`). Both lists are in the enum file.

The status words are the same as in the SL and BL journeys (`PENDING`, `IN_PROGRESS`, `COMPLETED`), with `FAILED` added for rejections.

---

## Step Chain

| #   | Step (`type`)                                 | Comes after (`parent_stop_id`) | Journey                                        |
| --- | --------------------------------------------- | ------------------------------ | ---------------------------------------------- |
| 1   | PERSONAL_INFORMATION                          | -                              | Both                                           |
| 2   | LOAN_OFFER                                    | PERSONAL_INFORMATION           | Both                                           |
| 3   | SINGLE_REDIRECTION or JOURNEY_OFFLINE         | LOAN_OFFER                     | SINGLE_REDIRECTION: single redirection (`ONLINE`); JOURNEY_OFFLINE: offline journey (`SEMI_ONLINE`) |
| 4   | KYC                                           | step 3                         | Both                                           |
| 5   | BANK_ACCOUNT_VERIFICATION                     | KYC                            | Both                                           |
| 6   | REPAYMENT                                     | BANK_ACCOUNT_VERIFICATION      | Both                                           |
| 7   | LOAN_AGREEMENT                                | REPAYMENT                      | Both                                           |

`BANK_ACCOUNT_VERIFICATION` comes before `REPAYMENT`, as decided in PL 2.0.3.

---

## Supported Status Values (`instructions.code`)

| Status      | Description                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| PENDING     | The step has not started.                                                                                    |
| IN_PROGRESS | The step has started and is not finished.                                                                    |
| COMPLETED   | The step is finished.                                                                                        |
| FAILED      | The step failed and the application is rejected. The fulfillment state is `REJECTED` and `error.code` carries the reason code. |

The 2.0.3 statuses map to these as follows: `INITIATED` becomes `IN_PROGRESS`, `SUCCESSFUL` becomes `COMPLETED`. For the loan offer, `FINALIZED` and `SELECTED` are replaced as shown below.

`FAILED` is final. In 2.0.3 it meant the step may be retried; here it means the application is rejected and the journey ends. While the lender retries a step (for example a second penny drop), the step stays `IN_PROGRESS`. It becomes `FAILED` only when the lender rejects the application.

A lender may not move the borrower to the other journey in the same application (for example from `F1` single redirection to `F2` offline journey when video KYC fails). To use the other journey, the borrower starts a new application.

---

## Steps, Methods and Statuses

| Step                      | Method or display name (`instructions.name`) | Status (`instructions.code`)              |
| ------------------------- | ---------------------------- | ----------------------------------------- |
| PERSONAL_INFORMATION      | Personal Information         | PENDING, COMPLETED                        |
| LOAN_OFFER                | Loan Offer                   | PENDING, IN_PROGRESS, COMPLETED           |
| SINGLE_REDIRECTION        | Single Redirection           | PENDING, IN_PROGRESS, COMPLETED           |
| JOURNEY_OFFLINE           | Journey Offline              | PENDING, IN_PROGRESS, COMPLETED           |
| KYC                       | OFFLINE, AADHAR, VKYC, LIVENESS | PENDING, IN_PROGRESS, COMPLETED, FAILED |
| BANK_ACCOUNT_VERIFICATION | PENNY DROP, PENNYLESS        | PENDING, IN_PROGRESS, COMPLETED, FAILED   |
| REPAYMENT                 | SI, E-MANDATE                | PENDING, IN_PROGRESS, COMPLETED, FAILED   |
| LOAN_AGREEMENT            | CLICKWRAP, AADHAR ESIGN      | PENDING, IN_PROGRESS, COMPLETED, FAILED   |

### Loan Offer

Mapping (2.0.3 used `FINALIZED` / `SELECTED`):

| When                                                       | LOAN_OFFER status |
| ---------------------------------------------------------- | ----------------- |
| The offer is shown (`on_select` with the offer)            | IN_PROGRESS       |
| The borrower accepts the offer on the lender's pages       | COMPLETED         |
| The lender cannot make an offer (`on_select` with no offer) | Not sent         |

When the lender cannot make an offer, `on_select` carries only `context` and `error` (the reason code, for example `80226` CIBIL rejection). There is no `message`, so no step statuses are sent.

The offer is valid for `quote.ttl` (`P15D` in the examples). The `OFFER_VALIDITY` tag of `LOAN_INFO` is not used.

### Single Redirection and Journey Offline

`SINGLE_REDIRECTION` or `JOURNEY_OFFLINE` covers the steps the borrower does on the lender's pages, from `KYC` to `LOAN_AGREEMENT`. It is `IN_PROGRESS` from the time the borrower accepts the offer, and becomes `COMPLETED` only when the last step inside it (`LOAN_AGREEMENT`) is `COMPLETED`. `parent_stop_id` only gives the order of the steps. It does not mean a step finishes before the steps that come after it.

It has no `FAILED` status. When the application is rejected, it stays `IN_PROGRESS`, and the failing step inside it is `FAILED`. This is intended.

In the offline journey, the offline step is the `JOURNEY_OFFLINE` step. While it is `IN_PROGRESS`, from the time the borrower accepts the offer until the loan agreement is signed, the item's `xinput.form_response.status` is `OFFLINE_PENDING`.

---

## When the Lender Sends the Statuses

- `on_search`: the catalog lists the steps the lender runs for each fulfillment (`F1` single redirection, `F2` offline journey), every step `PENDING`.
- `on_select` with the offer: `PERSONAL_INFORMATION` is `COMPLETED`, `LOAN_OFFER` is `IN_PROGRESS`, the other steps are `PENDING`.
- The lender sends an unsolicited `on_status` when the borrower accepts the offer (`LOAN_OFFER` `COMPLETED`, `SINGLE_REDIRECTION` or `JOURNEY_OFFLINE` `IN_PROGRESS`), and then after each step on its pages.
- The borrower app may send `select` again at any time after the `on_select` with the offer, on the same `transaction_id`, to get the latest step statuses. It sends the `submission_id` of the lender's journey form (`SINGLE_REDIRECTION` or `JOURNEY_OFFLINE`) only once it has one, that is, after the borrower finishes the lender's journey. The lender replies in `on_select` with the current step statuses. A repeated `select` must not start a new underwriting or change the offer.
- In the offline journey, `xinput.form_response.status` is `OFFLINE_PENDING` while the `JOURNEY_OFFLINE` step is `IN_PROGRESS`.
- When the loan agreement is signed, every step is `COMPLETED` and the fulfillment state is `SANCTIONED`. The lender then sends an unsolicited `on_confirm` when the loan is disbursed (fulfillment state `DISBURSED`).
- When the application is rejected, see Rejections below.

---

## Rejections

In every rejection during the journey, the lender sends an unsolicited `on_status` with fulfillment state `REJECTED`, `xinput.form_response.status` `REJECTED` and the reason in `error.code`. The rejection is final and the journey ends.

A borrower drop-off or an expired offer is not a rejection: no message is sent (see the last row).

| Case                                                                                 | `error.code`                                                                                              | Step statuses                                                                                                                                                           |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A step fails                                                                         | `80204` KYC failure, `80206` account verification failure, `80207` repayment setup failure, `80209` loan agreement signing failure (Aadhaar eSign or clickwrap) | The failing step is `FAILED`. The steps before it stay `COMPLETED`, the steps after it stay `PENDING`, and `SINGLE_REDIRECTION` or `JOURNEY_OFFLINE` stays `IN_PROGRESS`. |
| The lender rejects for a reason that is not a step, for example a policy or fraud check after KYC | For example `80246` lender policy                                                                         | No step is `FAILED`. Every step keeps the status it had.                                                                                                                |
| Disbursal fails after the loan agreement is signed (fulfillment state was `SANCTIONED`) | `80104` the lender could not disburse the loan amount                                                     | No step is `FAILED`. Every step stays `COMPLETED`. No `on_confirm` is sent, so there is no order.                                                                        |
| The borrower drops off, or the offer expires (`quote.ttl`, `P15D` in the examples)    | None                                                                                                      | The lender sends nothing. Every step keeps the status it had. The offer is not valid after `quote.ttl`, and the borrower starts a new application (new `search`).       |

---

## After Disbursal

After the `on_confirm` at disbursal, every step stays `COMPLETED`. The lender reports the loan in the order status, the fulfillment state and the status of each payment (`payments[].status`).

| Field                                                                       | Values                                                                                                                                                                      |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Order status                                                                | `ACTIVE` while the loan is being repaid, `COMPLETED` once it is closed (last EMI paid or foreclosure paid)                                                                  |
| Fulfillment state                                                           | `DISBURSED` while the loan is being repaid, `COMPLETED` once it is closed                                                                                                   |
| Instalment (`INSTALLMENT`)                                                  | `NOT-PAID` until it is paid, `PAID` once paid, `DELAYED` once it is missed, `DEFERRED` once a servicing payment covers it (part payment, missed EMI payment or foreclosure) |
| Servicing payment (`FORECLOSURE`, `PRE_PART_PAYMENT`, `MISSED_EMI_PAYMENT`) | `NOT-PAID` in the quote with the payment link, `PAID` once the borrower pays                                                                                                |

### When the Lender Sends Them

- An unsolicited `on_status` every time an EMI is paid. It sends the full order, and the only change is the paid instalment moving from `NOT-PAID` to `PAID`.
- An unsolicited `on_status` when an EMI is missed. It sends the full order, and the only change is the missed instalment moving from `NOT-PAID` to `DELAYED`.
- For foreclosure, part payment and a missed EMI, the borrower app sends `update` (`update_target` `payments`, with the payment label). The lender replies in `on_update` with the quote and a payment link, then sends an unsolicited `on_update` once the payment is `PAID`.
- For part payment, the borrower app sends the INR amount in `payments[].params.amount`. Before issuing a quote, the lender checks that the amount is a positive whole multiple of the order's `INSTALLMENT_AMOUNT` in the `LOAN_INFO` tag. The lender rejects an invalid amount before creating a quote or payment link. For an instalment of INR 34,509.67, INR 34,509.67 and INR 69,019.34 are valid multiples. INR 34,509.68 fails validation. Each instalment covered by a successful part payment becomes `DEFERRED`.

### Foreclosure Quote

The borrower app displays the amount due from `payments[].params.amount` on the entry labelled `FORECLOSURE`. The lender calculates this amount when it quotes the payoff. The payoff reflects the remaining principal after posted repayments (`OUTSTANDING_PRINCIPAL`), the interest outstanding at the quote date (`OUTSTANDING_INTEREST`), and applicable charges or adjustments. When the foreclosure payment lists a `BREAKUP`, its components add up to that payment amount.

In the foreclosure example, `items[].price.value` carries the original loan price of INR 209,558.04. The revised `quote.price.value` drops to INR 208,043.48 because early closure removes INR 2,187.84 in future interest and adds a foreclosure charge of INR 673.28. The revised total accounts for two paid EMIs (INR 69,019.34), upfront processing and insurance charges (INR 2,500.00), and the foreclosure payment (INR 136,524.14). The foreclosure payment comprises INR 134,655.56 in principal, INR 1,195.30 in interest and INR 673.28 in charges.

### Servicing Failures

| Case                                                              | What the lender sends                                                           | Payment statuses                                                                                                                                     |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| The lender cannot return a quote or payment link for the `update` | `on_update` with only `context` and `error`: `80212` payment initiation failure | No change. No servicing payment is added. See the Personal Loan - Missed EMI Payment (Payment initiation failure) flow.                              |
| The borrower pays, but the payment fails on the lender's side     | Unsolicited `on_update` with `error.code` `80213` payment completion failure    | The servicing payment stays `NOT-PAID`. The instalments do not change. See the Personal Loan - Missed EMI Payment (Payment completion failure) flow. |
| The borrower does not pay the quote                               | Nothing                                                                         | The servicing payment stays `NOT-PAID`. To pay later, the borrower app sends `update` again for a new quote and link.                                |

---

## Configurability of Stops

The steps listed above are **not a fixed or mandatory set** that every lender must run. A lender can skip a step it does not run.

### What the Protocol Enforces

Any step a lender sends must follow the protocol-defined structure and meaning:

- The defined structure of the stop.
- The defined `type` of the stop.
- The status values in `instructions.code` and the methods in `instructions.name` listed above.
- The order of the steps and the link between them through `parent_stop_id`.

Lenders should not change the meaning of an existing step or use an existing step type for a different purpose.

### How to Extend the List of Stops

A new step type, status or method needs ONDC approval:

1. The lender identifies the need for a new step, status or method.
2. The need is discussed with the ONDC team.
3. The ONDC team evaluates and agrees it.
4. Once approved, it is added to this document and the enum file and can be used by participants.

Lenders should **not** introduce new step types, statuses or methods without prior alignment with the ONDC team.
