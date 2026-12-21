const fs = require("fs");
const path = require("path");
const yaml = require("js-yaml");

// Flow steps can embed an example or reference a YAML file relative to the flow.
module.exports = function loadExample(value, file) {
  if (!value?.$ref) return value;

  const [target, fragment] = value.$ref.split("#");
  const exampleFile = target ? path.resolve(path.dirname(file), target) : file;
  const example = yaml.load(fs.readFileSync(exampleFile, "utf8"));
  if (!fragment) return example;

  return decodeURIComponent(fragment).slice(1).split("/").reduce((node, key) => {
    return node?.[key.replace(/~1/g, "/").replace(/~0/g, "~")];
  }, example);
};
