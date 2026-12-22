// Runs every spec check in tests/checks on the .yaml files under api/components.
// app.js runs it before the build (require("./tests")); `node tests` runs it alone.
// Exit code 1 if any check fails, so a broken file cannot reach build.yaml.
//
// Every check is defined in the CHECKS list below:
//   name    short id, shown in the output
//   want    what we want to be true, and why (printed when the check fails)
//   checks  what the check actually tests
//   run     the rule, in checks/<name>.js: run(ctx) returns a list of error
//           messages for one file ([] = passed)
//
// ctx = { file, text, lines, doc, parseError, used, config }
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");
const config = require("./config");

const CHECKS = [
  {
    name: "yaml-parse",
    want: "Every spec file loads, so the build, the Tunnel validator and Workbench can read it.",
    checks: "Each .yaml file parses with js-yaml. Syntax errors and duplicate keys fail.",
    run: require("./checks/yaml-parse"),
  },
  {
    name: "no-tabs",
    want: "Files load in every YAML parser, not only js-yaml.",
    checks: "No line has a tab character. js-yaml accepts some tabs, but stricter parsers (for example PyYAML) reject the file.",
    run: require("./checks/no-tabs"),
  },
  {
    name: "duplicate-anchors",
    want: "Every *alias points to the data the author meant.",
    checks: "No &anchor is defined twice in the same file. js-yaml silently keeps the last one, so an earlier *alias can get the wrong data. Comments and quoted text are skipped.",
    run: require("./checks/duplicate-anchors"),
  },
  {
    name: "context-domain-version",
    want: "Every example the spec publishes is a Personal Loan 2.3.0 message.",
    checks: "Each used example (reachable from index.yaml through $ref) with a context has context.domain ONDC:FIS12:PL and context.version 2.3.0. Old examples that no index uses are not checked.",
    run: require("./checks/context-domain-version"),
  },
  {
    name: "pl-servicing",
    want: "Published personal-loan servicing flows show valid part-payment and foreclosure amounts.",
    checks: "Part payments are positive INR amounts and whole EMI multiples when the disbursal is available. Foreclosure payments in INR reconcile with their payment breakup when present.",
    run: require("./checks/pl-servicing"),
  },
  {
    name: "pl-required-attributes",
    want: "Published personal-loan examples include the mandatory fields and tags for each action.",
    checks: "Checks mandatory fields and tags, plus documented requirements for dedupe, offer replies, step statuses, disbursal and servicing callbacks.",
    run: require("./checks/pl-required-attributes"),
  },
];

// Lists every .yaml / .yml file under dir, going into sub-folders.
// Folders in config.skipDirs (node_modules) are skipped.
// Returns the list of full file paths.
function listYamlFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (config.skipDirs.includes(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) listYamlFiles(fullPath, files);
    else if (/\.ya?ml$/.test(entry.name)) files.push(fullPath);
  }
  return files;
}

// Finds the files the spec uses: starts at the entry file (index.yaml) and follows
// every $ref to another file, then every $ref inside that file, and so on.
// $refs inside the same file ("#/...") are ignored. A file that does not parse is
// still listed but not followed (the yaml-parse check reports it).
// Returns a Set of full file paths.
function referencedFiles(file, seen = new Set()) {
  if (seen.has(file) || !fs.existsSync(file) || !/\.ya?ml$/.test(file)) return seen;
  seen.add(file);
  let doc;
  try {
    doc = yaml.load(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return seen; // reported by the yaml-parse check
  }
  // Goes through every value in the file and follows each $ref to another file.
  (function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node && typeof node === "object") {
      for (const [key, value] of Object.entries(node)) {
        if (key === "$ref" && typeof value === "string" && !value.startsWith("#")) {
          referencedFiles(path.resolve(path.dirname(file), value.split("#")[0]), seen);
        } else {
          walk(value);
        }
      }
    }
  })(doc);
  return seen;
}

// Runs every check in CHECKS on every .yaml file.
// For each file it reads the text, parses it once and passes the same ctx to each check.
// Prints one line per error, then, if anything failed, which checks failed with their
// "want", and exits with code 1 so the build does not run. Otherwise prints a pass line.
function runChecks() {
  const used = referencedFiles(path.join(config.root, config.entry));
  const files = listYamlFiles(config.root);
  const failedByCheck = Object.fromEntries(CHECKS.map((check) => [check.name, 0]));
  let failedFiles = 0;

  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    let doc;
    let parseError;
    try {
      doc = yaml.load(text);
    } catch (error) {
      parseError = error;
    }
    const ctx = { file, text, lines: text.split("\n"), doc, parseError, used: used.has(file), config };

    let fileFailed = false;
    for (const check of CHECKS) {
      const errors = check.run(ctx);
      if (!errors.length) continue;
      fileFailed = true;
      failedByCheck[check.name] += 1;
      for (const error of errors) {
        console.error(`[spec-checks] ${check.name}: ${path.relative(config.root, file)}: ${error}`);
      }
    }
    if (fileFailed) failedFiles += 1;
  }

  if (failedFiles) {
    for (const check of CHECKS) {
      if (failedByCheck[check.name]) {
        console.error(`[spec-checks] ${check.name} failed in ${failedByCheck[check.name]} file(s). Want: ${check.want}`);
      }
    }
    console.error(`[spec-checks] ${failedFiles} of ${files.length} files failed. Fix them before building.`);
    process.exit(1);
  }
  console.log(`[spec-checks] ${files.length} files passed ${CHECKS.length} checks (${CHECKS.map((c) => c.name).join(", ")}).`);
}

runChecks();
