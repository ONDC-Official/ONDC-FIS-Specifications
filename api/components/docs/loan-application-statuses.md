# Loan Application Statuses

The lender reports the progress of a Personal Loan application as a chain of steps (stops) in `fulfillments[].stops`. The steps use the Secured Loan and Business Loan status words, plus `FAILED`, and keep the method the lender used for each step. The Tunnel checks these values.

- The **step** is the stop `type`.
- The **status** is `instructions.code`.
- The **method** is `instructions.name`. It is sent only for the steps that have a method: KYC, bank account verification, repayment and loan agreement.
- Each stop is linked to the previous one by `parent_stop_id`.

This replaces the FIS12 2.0.3 model, where the same information was carried in tags with the statuses `INITIATED`, `SUCCESSFUL`, `FINALIZED` and `SELECTED`. Those statuses are not used in 2.3.0.

---

## Step Chain

| # | Step (`type`) | Notes |
| :- | :------------ | :---- |
| 1 | `PERSONAL_INFORMATION` | Personal details shared by the borrower in `search`. |
| 2 | `LOAN_OFFER` | The offer sent in `on_search` and accepted in `select`. |
| 3 | `SINGLE_REDIRECTION` or `JOURNEY_OFFLINE` | The lender's own journey. `JOURNEY_OFFLINE` is used in the offline journey. |
| 4 | `KYC` | |
| 5 | `BANK_ACCOUNT_VERIFICATION` | Always comes before `REPAYMENT`. |
| 6 | `REPAYMENT` | |
| 7 | `LOAN_AGREEMENT` | |

---

## Status Values

| Status (`instructions.code`) | Description |
| :--------------------------- | :---------- |
| `PENDING` | The step has not started. |
| `IN_PROGRESS` | The step is in progress. |
| `COMPLETED` | The step is completed. |
| `FAILED` | The step has failed. The fulfillment state moves to `REJECTED` and the message carries the error code. |

### LOAN_OFFER

| Event | Status |
| :---- | :----- |
| The offer is shown to the borrower (`on_search`) | `IN_PROGRESS` |
| The borrower accepts the offer (`select`, shown in `on_select`) | `COMPLETED` |

FIS12 2.0.3 used `FINALIZED` and `SELECTED` for this step. The mapping above is proposed and must be agreed in the review of this change.

### SINGLE_REDIRECTION and JOURNEY_OFFLINE

| Event | Status |
| :---- | :----- |
| The link to the lender's journey is sent with the accepted offer (`on_select`) | `PENDING` |
| The borrower is on the lender's journey | `IN_PROGRESS` |
| The whole journey is done: every later step, up to the loan agreement, is `COMPLETED` | `COMPLETED` |

The journey link is a form sent in `on_select`, so the borrower app may share its submission id in `select` (2.3.0: a form is submitted in the same action that sent it).

---

## Methods

| Step | Allowed methods (`instructions.name`) |
| :--- | :------------------------------------ |
| `KYC` | `OFFLINE`, `AADHAR`, `VKYC`, `LIVENESS` |
| `BANK_ACCOUNT_VERIFICATION` | `PENNY DROP`, `PENNYLESS` |
| `REPAYMENT` | `SI`, `E-MANDATE` |
| `LOAN_AGREEMENT` | `CLICKWRAP`, `AADHAR ESIGN` |

Example, in the middle of the journey:

```json
"stops": [
  { "id": "4", "parent_stop_id": "3", "type": "KYC",
    "instructions": { "name": "VKYC", "code": "COMPLETED" } },
  { "id": "5", "parent_stop_id": "4", "type": "BANK_ACCOUNT_VERIFICATION",
    "instructions": { "name": "PENNY DROP", "code": "IN_PROGRESS" } }
]
```

---

## Rejections During the Journey

When a step fails, the lender sends an unsolicited `on_status` in which the failing stop is `FAILED`, the fulfillment state is `REJECTED`, and `error` carries the reason code.

| Case | Failing step | Error code |
| :--- | :----------- | :--------- |
| KYC failure | `KYC` | `80204` |
| Account verification failure | `BANK_ACCOUNT_VERIFICATION` | `80206` |
| Repayment setup failure | `REPAYMENT` | `80207` |
| Loan agreement signing failure (Aadhaar eSign or clickwrap) | `LOAN_AGREEMENT` | `80209` |

---

## Rules

- A lender may skip a step it does not run. The chain then links to the previous step it does run, through `parent_stop_id`.
- Any step a lender runs must follow the structure and meaning defined here. A lender must not use an existing step type for a different purpose.
- A new step type, status or method needs ONDC approval before it is used. Discuss the requirement with the ONDC team first.
