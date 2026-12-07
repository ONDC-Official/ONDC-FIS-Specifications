// Strict checks on every spec file, run before the build (see app.js).
// The build stops with exit code 1 if any check fails, so a broken file
// cannot reach build.yaml or the Tunnel validator.
//
// - Every .yaml file must parse. js-yaml also rejects duplicate keys.
// - No tab characters: stricter YAML parsers reject them.
// - No anchor may be defined twice in the same file.
const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

const ROOT = __dirname;
const SKIP_DIRS = new Set(["node_modules"]);

function listYamlFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) listYamlFiles(fullPath, files);
    else if (/\.ya?ml$/.test(entry.name)) files.push(fullPath);
  }
  return files;
}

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
