// Rule for the "no-tabs" check (described in tests/index.js).
// Uses: lines, the file text split into lines.
// Returns: one error per line that has a tab character, or [] if there is none.
module.exports = function run({ lines }) {
  const errors = [];
  lines.forEach((line, i) => {
    if (line.includes("\t")) errors.push(`line ${i + 1}: tab character`);
  });
  return errors;
};
