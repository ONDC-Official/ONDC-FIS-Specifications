# Gold Loan: JSON application and offline branch appraisal (proposed)

This is an additive **draft profile** for `ONDC:FIS12:SL`, version `2.3.0`.
It does not change the existing LAMF flows or claim network approval. All names,
contacts, amounts, IDs and URLs are synthetic; example.com endpoints do not host
forms or KFS documents. Phone placeholders must be replaced with valid contacts.

## Sequence and interpretation

1. `search-master` discovers `GOLD_LOAN` through the gateway. `on-search-master`
   returns a parent product and an application/json xinput form descriptor.
2. The BAP obtains borrower consent and validates `form.data` against
   [the application schema](forms/gold-application.schema.json). Required fields
   are fullName, six-digit pincode and positive goldWeightGrams
   (decimal grams, up to three decimal places), plus at least one of mobileNumber
   or pan (`anyOf`, so both are allowed). ISO dateOfBirth is optional. The PAN
   `ABCDE1234F` is a synthetic format example, not a verified identity. Absence of
   optional identity fields must not be interpreted as consent to fetch data.
   This flow requires no Account Aggregator or bank statement upload.
3. `search-offer` targets the chosen provider in the same transaction, submitting
   the JSON data directly as `{field: {value: string}}`, following the SL LAMF
   single-redirection example. It is not a form-submission-ID callback.
4. `on-search-offer` returns a child offer, `parent_item_id`, provisional principal,
   TERM, INTEREST_RATE and KFS_LINK, plus eligible `location_ids`. All amounts
   and terms are **provisional**, subject to physical purity/weight appraisal.
   The KFS document must disclose this condition and all applicable fees, APR,
   repayment terms and validity; sample links are placeholders. `on-search-no-offer`
   is an alternative successful discovery result with no eligible items. The BAP
   must not create a selectable offer from it. Malformed/unauthorized requests
   follow existing network error semantics; this proposal adds no error code.
5. `select` references an eligible branch through both provider.locations and
   item.location_ids. The fulfillment stop resolves to that branch, with its main
   point of contact in stop.person.name and stop.contact.phone/email. The BPP
   must reject unknown or ineligible IDs and must not silently choose another
   branch. `on_select` reaffirms eligibility, PoC and provisional quote. The BAP
   displays them before `init` and `confirm`. All callbacks correlate transaction
   and request message IDs; separately initiated callbacks use new message IDs.
6. `on_confirm` creates the durable order ID with status ACTIVE. Confirmation is
   an appointment/lead acceptance, **not sanction, disbursal or acceptance of an
   unseen final contract**. No KYC, agreement or banking xinput is required online
   by this profile. Any required identity, banking, appraisal, consent and legal
   execution occur at the selected branch before funds move.
7. `status` queries the order. `on-status-appraisal` retains ACTIVE with fulfillment
   PENDING. The BPP reports a fresh immutable final quote/KFS only after the
   borrower has accepted final terms offline. `on-status-disbursed` retains ACTIVE
   (servicing continues) and uses fulfillment DISBURSED. Its quote price and
   NET_DISBURSED_AMOUNT are the actual INR amount, with final TERM on the item.
   Rejection instead uses order CANCELLED and fulfillment REJECTED, with a
   borrower-safe reason in state.descriptor.short_desc; it does not imply a
   cancellation requested by the borrower. Omit the rejected quote and disbursal
   amounts from that callback. These terminal origination alternatives
   are mutually exclusive. Never report disbursal from confirmation or appraisal.

Retain provider, product, offer, branch, fulfillment, transaction and order IDs
across the journey. Each new request has a fresh message ID. A synchronous ACK
only accepts a protocol message; it does not prove an offer, branch booking or
business outcome. Duplicate delivery must not create duplicate loans. Out-of-order
PENDING callbacks must not overwrite a known DISBURSED/REJECTED outcome. Revised
terms require explicit borrower acceptance offline; rejected quotes are not debts.

## Schema and compatibility review gates

The form schema is scoped to this profile's `xinput.form.data`, not the full ONDC
envelope. `application/json`, wrapped field values and this profile's field names
require network review. The bundled `beckn-core.zip` Form schema still excludes
application/json and permits only string-valued form.data, even though the SL
LAMF single-redirection examples use wrapped JSON values. This PR deliberately
leaves that upstream archive untouched. Full core-schema compatibility is **not
claimed**; the maintainers must reconcile the shared Form schema/build input
before approving or publishing this profile. No private form service is needed.

GOLD_LOAN, PENDING, INITIATED, REJECTED and DISBURSED already exist in this branch's
enum index. ACTIVE/CANCELLED exist in bundled Order schema. No new fulfillment
state or taxonomy code is introduced. Branch eligibility semantics, JSON field
names, and the rejection mapping above are proposed conventions, not inferred
compatibility with every previous Gold Loan deployment.

## Sources and validation

The layout follows `flows/lamf/single_redirection.yaml` and its linked SL examples.
Earlier Gold Loan examples were inspected at `draft-FIS12-2.0.3` (offline on_status
examples and gold-loan flows) and `release-FIS12-2.0.2` (`gold-load-without-acc-agg.yaml` and its
no-AA status examples), alongside the 2.0.2 draft select examples. The released
no-AA example still uses hosted KYC/banking forms; this proposed profile moves
those checks offline rather than copying that flow unchanged. Their `ONDC:FIS12` domain is intentionally not copied into this SL
branch. These sources are comparative, not evidence that their AA requirements
apply to the proposed no-AA profile.

Run `python3 api/components/examples/gold-loan-offline/verify-profile.py` from the
repository root. It verifies scoped field constraints, positive/negative cases,
ID and reference consistency, callback correlation and mutually exclusive outcome
examples. JSON is used as valid YAML for deterministic dependency-free checks.
Existing build utilities have no runnable test suite and reference an external
beckn-core directory; their success and full envelope validation are not claimed.
