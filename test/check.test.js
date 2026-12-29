'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {inspect, decode, limits} = require('../check.js');

const root = path.join(__dirname, '..');
const sample = fs.readFileSync(path.join(root, 'example.csv'), 'utf8');
const run = (input, options) => inspect(input, options).report;
const group = (report, code) => report.groups.find(g => g.code === code);
const cli = (...args) => spawnSync(process.execPath, ['check.js', ...args], {cwd:root, encoding:'utf8'});

test('example reports three errors and two warnings when checking the first column', () => {
  const r = run(sample, {key: 1});
  assert.deepEqual([r.rows, r.columns, r.errors, r.warnings], [7, 4, 3, 2]);
  assert.deepEqual(group(r, 'sameKey').examples, [{line:4, column:1, firstLine:2}]);
  assert.deepEqual(group(r, 'width').examples, [{line:5, column:0, actual:3, expected:4}]);
  assert.deepEqual(group(r, 'missingKey').examples, [{line:7, column:1}]);
  assert.equal(group(r, 'zero').count, 2);
});

test('ID checking is opt-in', () => assert.equal(run(sample).errors, 1));

test('whitespace around IDs is ignored while case and leading zeros matter', () => {
  const r = run('id,name\n X ,a\nx,b\nX,c\n02,d\n2,e\n ,f', {key:1});
  assert.equal(r.errors, 2);
  assert.equal(group(r, 'sameKey').examples[0].firstLine, 2);
  assert.equal(group(r, 'missingKey').count, 1);
});

test('UTF-8, BOM and CRLF work with Hindi data', () => {
  const input = '\uFEFFनाम,शहर\r\nलता,दिल्ली\r\n';
  const result = inspect(decode(Buffer.from(input)));
  assert.deepEqual(result.headers, ['नाम','शहर']);
  assert.equal(result.report.rows, 1);
  assert.deepEqual(result.report.groups, []);
});

test('separator detection skips quoted text and handles escaped quotes', () => {
  for (const [char, delimiter] of [[';', 'semicolon'], ['|', 'pipe'], ['\t', 'tab'], [',', 'comma']]) {
    const result = inspect('\n"one,""two,three"""' + char + 'b\n"hi' + char + '!"' + char + '3');
    assert.equal(result.report.delimiter, delimiter);
    assert.deepEqual(result.headers, ['one,"two,three"', 'b']);
    assert.equal(result.report.errors, 0);
  }
});

test('manual separator takes priority over a tie', () => {
  const result = inspect('title,name|city\nA|B', {delimiter:'pipe'});
  assert.deepEqual(result.headers, ['title,name','city']);
  assert.equal(result.report.errors, 0);
});

test('blank and normalized duplicate headers reference the original column', () => {
  const r = run('A, a , ,a\n1,2,3,4');
  assert.equal(group(r, 'blankHeader').count, 1);
  assert.deepEqual(group(r, 'sameHeader').examples.map(e => e.firstColumn), [1, 1]);
});

test('physical line numbers survive quoted newlines, CRLF and empty lines', () => {
  const r = run('id,text\r\n1,"hello\r\nworld"\r\n\r\n1,z\r2', {key:1});
  assert.equal(r.rows, 3);
  assert.deepEqual(group(r, 'sameKey').examples[0], {line:5, column:1, firstLine:2});
  assert.equal(group(r, 'width').examples[0].line, 6);
});

test('width mismatches do not contaminate ID or number checks', () => {
  const r = run('id,x\n001,a,b\n001,z\n,', {key:1});
  assert.equal(r.errors, 2);
  assert.equal(r.warnings, 1);
  assert.equal(group(r, 'sameKey'), undefined);
});

test('trailing empty fields survive even without a final newline', () => {
  assert.equal(run('id,x,y\n1,,\n2,3,').errors, 0);
});

test('empty records are skipped but quoted empty fields are retained', () => {
  const r = run('name\n\n""\n\n', {key:1});
  assert.equal(r.rows, 1);
  assert.equal(group(r, 'missingKey').count, 1);
  assert.equal(group(r, 'oneColumn').count, 1);
  assert.equal(group(run('a,b\n'), 'noRows').count, 1);
});

test('digit strings trigger only the applicable warning', () => {
  const r = run('a,b\n0,0123\n123456789012345,1234567890123456\n1.2,0.07');
  assert.equal(group(r, 'zero').count, 1);
  assert.equal(group(r, 'precision').count, 1);
  assert.equal(r.warnings, 2);
});

test('empty files, invalid bytes and NUL are rejected', () => {
  assert.throws(() => run('\n\r\n'), {code:'empty'});
  assert.throws(() => decode(Uint8Array.of(0xff, 0xfe)), {code:'encoding'});
  assert.throws(() => run('a,\0b'), {code:'encoding'});
});

test('quote errors have stable codes and locations', () => {
  for (const [row, code] of [['a,"x', 'unclosed'], ['a,x"y', 'quote'], ['a,"b"x', 'afterQuote']]) {
    assert.throws(() => run('a,b\n' + row), {code, line:2, column:2});
  }
});

test('invalid key and separator fail rather than silently falling back', () => {
  for (const key of [-1, 0.5, 3]) assert.throws(() => run('a,b', {key}), {code:'key'});
  assert.throws(() => run('a,b', {delimiter:'constructor'}), {code:'delimiter'});
});

test('report counts all hits and bounds examples without revealing data', () => {
  const r = run('secret_header,x\n' + 'secret_value,001\n'.repeat(110), {key:1});
  assert.equal(group(r, 'sameKey').count, 109);
  assert.equal(group(r, 'sameKey').examples.length, limits.examples);
  assert.doesNotMatch(JSON.stringify(r), /secret|001/);
});

test('byte, column and row limits are enforced', () => {
  assert.throws(() => run('अ'.repeat(Math.ceil(limits.bytes / 3))), {code:'size'});
  assert.throws(() => decode(new Uint8Array(limits.bytes + 1)), {code:'size'});
  assert.throws(() => run(','.repeat(limits.columns)), {code:'columns'});
  assert.throws(() => run('a,b\n'.repeat(limits.records + 1)), {code:'records'});
});

test('CLI returns machine-readable output and error status', () => {
  const bad = cli('example.csv', '--key', '1');
  assert.equal(bad.status, 1);
  assert.deepEqual(JSON.parse(bad.stdout), run(sample, {key:1}));
  const invalid = cli('example.csv', '--key', '0');
  assert.equal(invalid.status, 2);
  assert.equal(JSON.parse(invalid.stderr).error, 'usage');
  assert.equal(cli('--help').status, 0);
});
