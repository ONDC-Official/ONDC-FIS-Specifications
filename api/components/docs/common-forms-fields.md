# Common Forms Fields

| Form Field Name | Form Headings | Use-case Name | Form Field Type | Required | Regex | ENUM | FORMAT |
|---|---|---|---|---|---|---|---|
| panName | PERSONAL_INFORMATION | Personal Loan | string | true | `^[A-Za-z][A-Za-z .'-]*$` | - |  |
| personalEmail | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$` | - |  |
| officialEmail | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$` | - |  |
| dob | PERSONAL_INFORMATION |  | string | true | `^\d{4}-(0[1-9]\|1[0-2])-(0[1-9]\|[12][0-9]\|3[01])$` | - | YYYY-MM-DD |
| gender | PERSONAL_INFORMATION |  | enum | true | - | Male\|Female\|Transgender |  |
| pan | PERSONAL_INFORMATION |  | string | true | `^[A-Z]{5}[0-9]{4}[A-Z]$` | - |  |
| contactNumber | PERSONAL_INFORMATION |  | string | true | `^(?:\+91[\s-]?\|91\|0)?[6-9]\d{9}$` | - |  |
| employmentType | PERSONAL_INFORMATION |  | enum | true | - | Salaried\|Self Employment |  |
| annualIncome | PERSONAL_INFORMATION |  | string | true | `^(?!0+(\.0+)?$)\d+(\.\d{1,2})?$` | - | Annual, in INR |
| companyName | PERSONAL_INFORMATION |  | string | false | `^[A-Za-z0-9][A-Za-z0-9 &.,'()/-]*$` | - |  |
| udyamNumber | PERSONAL_INFORMATION |  | string | false | `^[a-zA-Z0-9-]+$` | - |  |
| addressL1 | PERSONAL_INFORMATION |  | string | false | `^[A-Za-z0-9\s,./#&'():-]+$` | - |  |
| addressL2 | PERSONAL_INFORMATION |  | string | false | `^[A-Za-z0-9\s,./#&'():-]+$` | - |  |
| city | PERSONAL_INFORMATION |  | string | false | `^[A-Za-z][A-Za-z .'-]*$` | - |  |
| state | PERSONAL_INFORMATION |  | string | false | `^[A-Za-z][A-Za-z .'-]*$` | - |  |
| pincode | PERSONAL_INFORMATION |  | string | false | `^[1-9][0-9]{5}$` | - |  |
| bureauConsent | PERSONAL_INFORMATION |  | boolean | true | - | - |  |
| endUse | PERSONAL_INFORMATION |  | enum | true | - | Purchase of Consumer Durables\|Education\|Travel\|Health\|Other Consumption Purposes |  |

`companyName` is required when `employmentType` is `Salaried`. It is optional for `Self Employment`.
