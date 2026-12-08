# Common Forms Fields

Personal Loan publishes its personal details form inline in the `on_search` catalog item, under the form heading `PERSONAL_INFORMATION`, with `mime_type: none`. Each field is declared with its type (`string`, `enum` or `boolean`). The borrower app renders the form on its own screen and submits the values in `xinput.form.data` of `search`, as 2.3.0 requires for a form sent in `on_search`. The lender answers with the offer in `on_search`.

There is no Account Aggregator field (`aa_id`) and no loan amount form (`SET_LOAN_AMOUNT`) in Personal Loan.

| Form Field Name | Form Headings | Use-case Name | Form Field Type | Required | Regex | ENUM | FORMAT |
|---|---|---|---|---|---|---|---|
| pan | PERSONAL_INFORMATION | Personal Loan | string | true | `^[A-Z]{5}[0-9]{4}[A-Z]$` | - |  |
| panName | PERSONAL_INFORMATION |  | string | true | `^[A-Za-z]+(?:\s[A-Za-z]+)*$` | - | Name as on PAN |
| dob | PERSONAL_INFORMATION |  | string | true | `^(0[1-9]\|[12][0-9]\|3[01])/(0[1-9]\|1[0-2])/\d{4}$` | - | DD/MM/YYYY |
| gender | PERSONAL_INFORMATION |  | enum | true | - | Male\|Female\|Transgender |  |
| contactNumber | PERSONAL_INFORMATION |  | string | true | `^(?:\+91\|91)?[6-9]\d{9}$` | - |  |
| personalEmail | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$` | - |  |
| officialEmail | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$` | - |  |
| employmentType | PERSONAL_INFORMATION |  | enum | true | - | Salaried\|Self Employment |  |
| income | PERSONAL_INFORMATION |  | string | true | `^(?!0+(\.0+)?$)\d+(\.\d{1,2})?$` | - |  |
| companyName | PERSONAL_INFORMATION |  | string | true | `^[a-zA-Z]+(?:[ .'-][a-zA-Z]+)*$` | - |  |
| udyamNumber | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z0-9-]+$` | - |  |
| addressL1 | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z0-9\s,.-/]+$` | - |  |
| addressL2 | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z0-9\s,.-/]+$` | - |  |
| city | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z]+(?:[ .'-][a-zA-Z]+)*$` | - |  |
| state | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z]+(?:[ .'-][a-zA-Z]+)*$` | - |  |
| pincode | PERSONAL_INFORMATION |  | string | false | `^[1-9][0-9]{5}$` | - |  |
| endUse | PERSONAL_INFORMATION |  | enum | true | - | Purchase of Consumer Durables\|Education\|Travel\|Health\|Other Consumption Purposes |  |
| bureauConsent | PERSONAL_INFORMATION |  | boolean | true | - | - | Borrower's consent for the lender to pull the credit bureau report |
