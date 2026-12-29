'use strict';

// Shared by the offline page and the command line. Reports never include cell values.
const CsvCheck = (() => {
  const limits = {bytes: 5 * 1024 * 1024, records: 100000, columns: 1024, examples: 50};
  const separators = {comma: ',', semicolon: ';', tab: '\t', pipe: '|'};
  class Problem extends Error {
    constructor(code, line = 0, column = 0) {
      super(code);
      Object.assign(this, {code, line, column});
    }
  }

  function decode(bytes) {
    if (bytes.byteLength > limits.bytes) throw new Problem('size');
    try {
      return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
    } catch {
      throw new Problem('encoding');
    }
  }

  // Only count separators outside quotes in the first non-empty logical record.
  function detect(text) {
    const counts = {comma: 0, semicolon: 0, tab: 0, pipe: 0};
    let quoted = false, started = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (quoted && text[i + 1] === '"') i++;
        else quoted = !quoted;
      } else if (!quoted) {
        if (c === '\n' || c === '\r') {
          if (started) break;
          continue;
        }
        if (c === ',') counts.comma++;
        if (c === ';') counts.semicolon++;
        if (c === '\t') counts.tab++;
        if (c === '|') counts.pipe++;
      }
      started = true;
    }
    return Object.keys(counts).reduce((a, b) => counts[b] > counts[a] ? b : a);
  }

  function* records(text, sep) {
    let line = 1, start = 1, fields = [], value = '', quoted = false, closed = false;
    let offset = 0, count = 0;
    function finishField() {
      if (fields.length >= limits.columns) throw new Problem('columns', line);
      fields.push(value);
      value = '';
      closed = false;
    }
    for (let i = 0; i <= text.length; i++) {
      const c = text[i];
      const end = i === text.length;
      const newline = c === '\n' || c === '\r';
      if (quoted) {
        if (end) throw new Problem('unclosed', start, fields.length + 1);
        if (c === '"') {
          if (text[i + 1] === '"') { value += '"'; i++; }
          else { quoted = false; closed = true; }
        } else if (newline) {
          if (c === '\r' && text[i + 1] === '\n') i++;
          line++;
          value += '\n';
        } else value += c;
      } else if (newline || end) {
        if (i > offset) {
          if (++count > limits.records) throw new Problem('records', start);
          finishField();
          yield {line: start, fields};
          fields = [];
        }
        if (c === '\r' && text[i + 1] === '\n') i++;
        offset = i + 1;
        start = ++line;
      } else if (c === sep) finishField();
      else if (closed) throw new Problem('afterQuote', line, fields.length + 1);
      else if (c === '"') {
        if (value.length) throw new Problem('quote', line, fields.length + 1);
        quoted = true;
      } else value += c;
    }
  }

  function inspect(input, {delimiter = 'auto', key = 0} = {}) {
    if (input.length > limits.bytes || new TextEncoder().encode(input).length > limits.bytes)
      throw new Problem('size');
    const text = input.replace(/^\uFEFF/, '');
    if (text.includes('\0')) throw new Problem('encoding');
    if (delimiter === 'auto') delimiter = detect(text);
    if (!Object.hasOwn(separators, delimiter)) throw new Problem('delimiter');
    const reader = records(text, separators[delimiter]);
    const header = reader.next().value;
    if (!header) throw new Problem('empty');
    const headers = header.fields;
    if (!Number.isInteger(key) || key < 0 || key > headers.length) throw new Problem('key');
    const report = {delimiter, key, columns: headers.length, rows: 0, errors: 0, warnings: 0, groups: []};
    const groups = new Map(), names = new Map(), keys = new Map();
    function flag(code, line, column, extra = {}, severity = 'error') {
      if (!groups.has(code)) {
        const group = {code, severity, count: 0, examples: []};
        groups.set(code, group);
        report.groups.push(group);
      }
      const group = groups.get(code);
      group.count++;
      if (group.examples.length < limits.examples) group.examples.push({line, column, ...extra});
      if (severity === 'error') report.errors++;
      else report.warnings++;
    }
    headers.forEach((raw, index) => {
      const name = raw.trim().toLowerCase();
      if (!name) flag('blankHeader', header.line, index + 1);
      else if (names.has(name)) flag('sameHeader', header.line, index + 1, {firstColumn: names.get(name)});
      else names.set(name, index + 1);
    });
    for (const {fields, line} of reader) {
      report.rows++;
      if (fields.length !== headers.length) {
        flag('width', line, 0, {actual: fields.length, expected: headers.length});
        continue;
      }
      if (key) {
        const id = fields[key - 1].trim();
        if (!id) flag('missingKey', line, key);
        else if (keys.has(id)) flag('sameKey', line, key, {firstLine: keys.get(id)});
        else keys.set(id, line);
      }
      fields.forEach((cell, index) => {
        const token = cell.trim();
        if (/^0[0-9]+$/.test(token)) flag('zero', line, index + 1, {}, 'warning');
        else if (/^[0-9]{16,}$/.test(token)) flag('precision', line, index + 1, {}, 'warning');
      });
    }
    if (!report.rows) flag('noRows', header.line, 0, {}, 'warning');
    if (headers.length === 1) flag('oneColumn', header.line, 0, {}, 'warning');
    report.groups.sort((a, b) => (a.severity === 'warning') - (b.severity === 'warning'));
    return {headers, report};
  }
  return {inspect, decode, Problem, limits};
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CsvCheck;
  if (require.main === module) {
    const fs = require('node:fs');
    const [file, ...args] = process.argv.slice(2);
    const usage = 'node check.js FILE [--key N] [--delimiter auto|comma|semicolon|tab|pipe]';
    if (file === '--help') console.log(usage);
    else {
      try {
        const options = {};
        if (!file) throw new CsvCheck.Problem('usage');
        for (let i = 0; i < args.length; i += 2) {
          const arg = args[i], value = args[i + 1];
          if (arg === '--key' && /^[1-9][0-9]*$/.test(value)) options.key = Number(value);
          else if (arg === '--delimiter' && value) options.delimiter = value;
          else throw new CsvCheck.Problem('usage');
        }
        const stat = fs.statSync(file);
        if (!stat.isFile()) throw new CsvCheck.Problem('file');
        if (stat.size > CsvCheck.limits.bytes) throw new CsvCheck.Problem('size');
        const {report} = CsvCheck.inspect(CsvCheck.decode(fs.readFileSync(file)), options);
        console.log(JSON.stringify(report, null, 2));
        process.exitCode = report.errors ? 1 : 0;
      } catch (err) {
        console.error(JSON.stringify({error: err.code || 'file', line: err.line, column: err.column, usage}));
        process.exitCode = 2;
      }
    }
  }
}
