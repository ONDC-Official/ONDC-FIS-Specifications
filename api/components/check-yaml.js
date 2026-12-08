// Strict checks on every spec file, run before the build (see app.js).
// The build stops with exit code 1 if any check fails, so a broken file
// cannot reach build.yaml or the Tunnel validator.
//
// - Every .yaml file must parse. js-yaml also rejects duplicate keys.
// - No tab characters: stricter YAML parsers reject them.
// - No anchor may be defined twice in the same file.
// - Every example the spec uses (reachable from index.yaml through $ref) must
//   use context.domain ONDC:FIS12:PL and version 2.3.0.
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const ROOT = __dirname;
const SKIP_DIRS = new Set(["node_modules"]);
const DOMAIN = "ONDC:FIS12:PL";
const VERSION = "2.3.0";

function listYamlFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) listYamlFiles(fullPath, files);
    else if (/\.ya?ml$/.test(entry.name)) files.push(fullPath);
  }
  return files;
}

// Files the spec uses: everything reachable from index.yaml through $ref.
function referencedFiles(file, seen = new Set()) {
  if (seen.has(file) || !fs.existsSync(file) || !/\.ya?ml$/.test(file)) return seen;
  seen.add(file);
  let doc;
  try {
    doc = yaml.load(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return seen; // reported as a parse error below
  }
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
const USED = referencedFiles(path.join(ROOT, "index.yaml"));

function checkFile(file) {
  const errors = [];
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split("\n");

  lines.forEach((line, i) => {
    if (line.includes("\t")) errors.push(`line ${i + 1}: tab character`);
  });

  const anchors = {};
  lines.forEach((line, i) => {
    const code = line.replace(/(^|\s)#.*$/, "");
    for (const match of code.matchAll(/(?:^|[\s[{,])&([^\s,[\]{}]+)/g)) {
      const name = match[1];
      if (anchors[name]) {
        errors.push(`line ${i + 1}: anchor &${name} already defined on line ${anchors[name]}`);
      } else {
        anchors[name] = i + 1;
      }
    }
  });

  let doc;
  try {
    doc = yaml.load(text);
  } catch (error) {
    errors.push(error.message.split("\n")[0]);
  }

  if (doc && USED.has(file) && doc.context) {
    if (doc.context.domain !== DOMAIN) {
      errors.push(`context.domain is "${doc.context.domain}", expected "${DOMAIN}"`);
    }
    if (String(doc.context.version) !== VERSION) {
      errors.push(`context.version is "${doc.context.version}", expected "${VERSION}"`);
    }
  }

  return errors;
}

const files = listYamlFiles(ROOT);
let failed = 0;
for (const file of files) {
  const errors = checkFile(file);
  if (errors.length) {
    failed += 1;
    for (const error of errors) {
      console.error(`[check-yaml] ${path.relative(ROOT, file)}: ${error}`);
    }
  }
}

if (failed) {
  console.error(`[check-yaml] ${failed} of ${files.length} files failed. Fix them before building.`);
  process.exit(1);
}
console.log(`[check-yaml] ${files.length} files passed.`);
