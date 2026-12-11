// Rule for the "yaml-parse" check (described in tests/index.js).
// Uses: parseError, the error js-yaml threw while parsing the file (undefined if it parsed).
// Returns: the first line of the parse error, or [] if the file parsed.
module.exports = function run({ parseError }) {
  return parseError ? [parseError.message.split("\n")[0]] : [];
};
