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
      // Keep a UTF-8 BOM for edited copies. inspect skips it during parsing.
      return new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes);
    } catch {
      throw new Problem('encoding');
    }
  }

  // Use subsequent records to disambiguate punctuation in column names.
  function detect(text) {
    const samples = [];
    let counts = {comma: 0, semicolon: 0, tab: 0, pipe: 0};
    let quoted = false, started = false;
    for (let i = 0; i <= text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (quoted && text[i + 1] === '"') i++;
        else quoted = !quoted;
      } else if (!quoted) {
        if (i === text.length || c === '\n' || c === '\r') {
          if (started) samples.push(counts);
          if (samples.length === 12) break;
          counts = {comma: 0, semicolon: 0, tab: 0, pipe: 0};
          started = false;
          continue;
        }
        if (c === ',') counts.comma++;
        if (c === ';') counts.semicolon++;
        if (c === '\t') counts.tab++;
        if (c === '|') counts.pipe++;
      }
      started = true;
    }
    const first = samples[0] || counts;
    function score(key) {
      if (!first[key]) return 0;
      const consistent = samples.filter(row => row[key] === first[key]).length;
      return consistent * (limits.columns + 1) + Math.min(first[key], limits.columns);
    }
    return Object.keys(first).reduce((a, b) => score(b) > score(a) ? b : a);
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
          yield {line: start, fields, offset, end: i};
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

  function checkSize(input) {
    if (input.length > limits.bytes || new TextEncoder().encode(input).length > limits.bytes)
      throw new Problem('size');
  }

  function inspect(input, {delimiter = 'auto', key = 0, required = []} = {}) {
    checkSize(input);
    const text = input.replace(/^\uFEFF/, '');
    if (text.includes('\0')) throw new Problem('encoding');
    if (delimiter === 'auto') delimiter = detect(text);
    if (!Object.hasOwn(separators, delimiter)) throw new Problem('delimiter');
    const reader = records(text, separators[delimiter]);
    const header = reader.next().value;
    if (!header) throw new Problem('empty');
    const headers = header.fields;
    if (!Number.isInteger(key) || key < 0 || key > headers.length) throw new Problem('key');
    if (!Array.isArray(required) || required.some(n => !Number.isInteger(n) || n < 1 || n > headers.length))
      throw new Problem('required');
    required = [...new Set(required)].filter(n => n !== key).sort((a, b) => a - b);
    const report = {delimiter, key, required, columns: headers.length, rows: 0, errors: 0, warnings: 0, groups: []};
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
      for (const column of required) {
        if (!fields[column - 1].trim()) flag('requiredValue', line, column);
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

  // Keep editable content separate from the value-free report.
  function recordAt(input, delimiter, line) {
    checkSize(input);
    if (!Object.hasOwn(separators, delimiter)) throw new Problem('delimiter');
    const bom = input.startsWith('\uFEFF') ? 1 : 0;
    for (const record of records(input.slice(bom), separators[delimiter])) {
      if (record.line !== line) continue;
      const offset = bom + record.offset, end = bom + record.end;
      return {offset, end, raw: input.slice(offset, end), fields: record.fields};
    }
    throw new Problem('record', line);
  }

  function parseEdit(raw, delimiter) {
    checkSize(raw);
    if (!Object.hasOwn(separators, delimiter)) throw new Problem('delimiter');
    if (raw.includes('\0')) throw new Problem('encoding');
    const row = records(raw, separators[delimiter]).next().value;
    if (!row || row.offset !== 0 || row.end !== raw.length) throw new Problem('record');
    return row.fields;
  }

  function replaceRecord(input, report, line, raw) {
    const target = recordAt(input, report.delimiter, line);
    if (parseEdit(raw, report.delimiter).length !== report.columns) throw new Problem('width', line);
    const next = input.slice(0, target.offset) + raw + input.slice(target.end);
    checkSize(next);
    return next;
  }

  function formatRecord(fields, delimiter) {
    if (!Object.hasOwn(separators, delimiter)) throw new Problem('delimiter');
    const sep = separators[delimiter];
    return fields.map(value => {
      if (value.includes(sep) || /["\r\n]/.test(value) || (fields.length === 1 && !value))
        return '"' + value.replaceAll('"', '""') + '"';
      return value;
    }).join(sep);
  }

  // Only include controlled codes and numeric positions in the shareable CSV.
  function issueCsv(report) {
    const rows = ['severity,issue,total,line,column,first_line,first_column,expected,actual'];
    for (const group of report.groups) {
      for (const item of group.examples) {
        rows.push([group.severity, group.code, group.count, item.line, item.column || '',
          item.firstLine, item.firstColumn, item.expected, item.actual].join(','));
      }
    }
    return rows.join('\r\n') + '\r\n';
  }
  return {inspect, decode, recordAt, parseEdit, formatRecord, replaceRecord, issueCsv, Problem, limits};
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CsvCheck;
  if (require.main === module) {
    const fs = require('node:fs');
    const [file, ...args] = process.argv.slice(2);
    const usage = 'node check.js FILE [--key N] [--require N,N] [--delimiter auto|comma|semicolon|tab|pipe] [--format json|csv]';
    if (file === '--help') console.log(usage);
    else {
      try {
        const options = {};
        let format = 'json';
        if (!file) throw new CsvCheck.Problem('usage');
        for (let i = 0; i < args.length; i += 2) {
          const arg = args[i], value = args[i + 1];
          if (arg === '--key' && /^[1-9][0-9]*$/.test(value)) options.key = Number(value);
          else if (arg === '--require' && /^[1-9][0-9]*(,[1-9][0-9]*)*$/.test(value))
            options.required = value.split(',').map(Number);
          else if (arg === '--format' && ['csv', 'json'].includes(value)) format = value;
          else if (arg === '--delimiter' && value) options.delimiter = value;
          else throw new CsvCheck.Problem('usage');
        }
        const stat = fs.statSync(file);
        if (!stat.isFile()) throw new CsvCheck.Problem('file');
        if (stat.size > CsvCheck.limits.bytes) throw new CsvCheck.Problem('size');
        const {report} = CsvCheck.inspect(CsvCheck.decode(fs.readFileSync(file)), options);
        if (format === 'csv') process.stdout.write(CsvCheck.issueCsv(report));
        else console.log(JSON.stringify(report, null, 2));
        process.exitCode = report.errors ? 1 : 0;
      } catch (err) {
        console.error(JSON.stringify({error: err.code || 'file', line: err.line, column: err.column, usage}));
        process.exitCode = 2;
      }
    }
  }
}
