// Rule for the "context-domain-version" check (described in tests/index.js).
// Uses: doc (the parsed file), used (true if index.yaml reaches it through $ref) and
// config (the expected domain and version).
// Returns: an error for a wrong context.domain and one for a wrong context.version, or []
// if both are right, the file is not used, or it has no context.
module.exports = function run({ doc, used, config }) {
  if (!used || !doc || !doc.context) return [];
  const errors = [];
  if (doc.context.domain !== config.domain) {
    errors.push(`context.domain is "${doc.context.domain}", expected "${config.domain}"`);
  }
  if (String(doc.context.version) !== config.version) {
    errors.push(`context.version is "${doc.context.version}", expected "${config.version}"`);
  }
  return errors;
};
