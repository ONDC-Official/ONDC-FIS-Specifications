# Spec checks

Checks that run on every `.yaml` file under `api/components` before the build.
If any check fails, they name the file and line, exit with code 1 and the build does not run,
so a broken file cannot reach `build.yaml`, the Tunnel validator or Workbench.

`app.js` runs them with `require("./tests")` before it builds. They can also run alone with `node tests`.

## How to run

```
cd api/components
node tests      # checks only
node app.js     # checks, then the build
```

## What we check

| Check | What we want | What it checks | Files |
|---|---|---|---|
| `yaml-parse` | Every spec file loads, so the build, the Tunnel validator and Workbench can read it. | Each file parses with js-yaml. Syntax errors and duplicate keys fail. | All |
| `no-tabs` | Files load in every YAML parser, not only js-yaml. | No line has a tab character. Stricter parsers (for example PyYAML) reject tabs. | All |
| `duplicate-anchors` | Every `*alias` points to the data the author meant. | No `&anchor` is defined twice in one file. js-yaml silently keeps the last one. Comments and quoted text (for example a regex with `&.`) are not anchors. | All |
| `context-domain-version` | Every published example is a Personal Loan 2.3.0 message. | Each example with a `context` has `context.domain` `ONDC:FIS12:PL` and `context.version` `2.3.0`. | Used files only |
| `pl-servicing` | Published personal-loan servicing flows show valid payment amounts. | Part payments are positive INR amounts and whole EMI multiples when the matching disbursal is available. Foreclosure amounts in INR are non-negative and match the sum of the payment breakup when present. | Used flow files only |
| `pl-required-attributes` | Published examples satisfy the shared mandatory field rules for their action. | Checks required fields and tags, plus documented requirements for dedupe, offer replies, disbursal and servicing callbacks. Step statuses are only `PENDING`, `IN_PROGRESS`, `COMPLETED` or `FAILED`, and `on_confirm` is only at fulfillment state `DISBURSED`. | Used PL examples and flows |

"Used files" are the files reachable from `index.yaml` through `$ref`. Old examples that no index points to are not checked for domain and version.

## Folder layout

```
tests/
├── index.js        defines every check (name, want, checks) and runs them
├── config.js       root folder, skipped folders, expected domain and version
├── checks/         the rule of each check (one run function per file)
└── README.md       this file
```

## Add a check

1. Add a file in `checks/` that exports one function, `run(ctx)`.
   It gets `{ file, text, lines, doc, parseError, used, config }` for one file and returns a list of error messages (`[]` means it passed).
2. Add an entry to the `CHECKS` list in `index.js` with its `name`, `want`, `checks` and `run`.
3. Add a row to the table above.

## Output

```
[spec-checks] no-tabs: tags/default/index.yaml: line 12: tab character
[spec-checks] no-tabs failed in 1 file(s). Want: Files load in every YAML parser, not only js-yaml.
[spec-checks] 1 of 135 files failed. Fix them before building.
```
