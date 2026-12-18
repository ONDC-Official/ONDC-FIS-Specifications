// Rule for the "duplicate-anchors" check (described in tests/index.js).
// Uses: lines, the file text split into lines. Comments and quoted text are ignored.
// Returns: one error for each &anchor defined again after its first line, or [] if none.
module.exports = function run({ lines }) {
  const errors = [];
  const firstLine = {};
  lines.forEach((line, i) => {
    const code = line
      .replace(/'(?:[^']|'')*'|"(?:[^"\\]|\\.)*"/g, "''") // ignore quoted text, e.g. a regex with " &."
      .replace(/(^|\s)#.*$/, ""); // ignore comments
    // An anchor starts after a space, [, {, comma or the line start, so "AT&T" or "a=1&b=2" are not anchors.
    for (const match of code.matchAll(/(?:^|[\s[{,])&([^\s,[\]{}]+)/g)) {
      const name = match[1];
      if (firstLine[name]) {
        errors.push(`line ${i + 1}: anchor &${name} already defined on line ${firstLine[name]}`);
      } else {
        firstLine[name] = i + 1;
      }
    }
  });
  return errors;
};
