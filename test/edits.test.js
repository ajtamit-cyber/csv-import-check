'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {Script} = require('node:vm');
const {inspect, decode, parseEdit, formatRecord, recordAt, replaceRecord, issueCsv} = require('../check.js');
const build = require('../build.js');
const root = path.join(__dirname, '..');
const run = (text, options) => inspect(text, options).report;
const cli = (...args) => spawnSync(process.execPath, ['check.js', 'example.csv', ...args], {cwd:root, encoding:'utf8'});

test('consistent rows outweigh punctuation in a heading', () => {
  const input = 'country, city, district;id\nDelhi;1\nMumbai;2\nPune;3';
  assert.equal(run(input).delimiter, 'semicolon');
  assert.equal(run(input).errors, 0);
  assert.equal(run('id|title,unit\n1|"pen,\nblue"\n2|paper').delimiter, 'pipe');
  assert.equal(run('id\tname, city\n1\tA\n2\tB').delimiter, 'tab');
});

test('required columns report blanks and skip malformed rows', () => {
  const r = run('id,x,y\nA, ,1\nB,a,""\nC', {required:[3,2,2]});
  assert.deepEqual(r.required, [2,3]);
  assert.equal(r.errors, 3);
  assert.deepEqual(r.groups.find(g => g.code === 'requiredValue').examples,
    [{line:2,column:2},{line:3,column:3}]);
});

test('missing ID is counted once if also marked required', () => {
  const r = run('id,name\n,Leela', {key:1, required:[1]});
  assert.equal(r.errors, 1);
  assert.deepEqual(r.required, []);
  assert.equal(r.groups[0].code, 'missingKey');
});

test('reject invalid column rules', () => {
  for (const required of [[3], [-1], [1.5], [0], '1', null])
    assert.throws(() => run('id,name', {required}), {code:'required'});
});

test('editing a multiline record preserves every byte outside that record', () => {
  const before = '\uFEFFid,name\r\n\r\n1,"a\r\nb"\r\n2,अमित\r\n';
  const text = decode(Buffer.from(before));
  assert.equal(text, before);
  const row = recordAt(text, 'comma', 3);
  assert.equal(row.raw, '1,"a\r\nb"');
  assert.deepEqual(row.fields, ['1', 'a\nb']);
  assert.throws(() => recordAt(text, 'comma', 4), {code:'record'});
  const next = replaceRecord(text, run(text), 3, '3,book');
  assert.equal(next, '\uFEFFid,name\r\n\r\n3,book\r\n2,अमित\r\n');
  assert.equal(recordAt(next, 'comma', 4).fields[1], 'अमित');
});

test('formatting and parsing round trip special characters for every delimiter', () => {
  for (const delimiter of ['comma', 'tab', 'semicolon', 'pipe']) {
    for (const fields of [[''], ['',''], ['a,b', 'one\ttwo','x|y','semi;','he said "yes"', '1\n2', '  A ', 'घर']])
      assert.deepEqual(parseEdit(formatRecord(fields, delimiter), delimiter), fields);
  }
});

test('record editor rejects a second row, invalid quotes and incomplete widths', () => {
  const source = 'id,x\n1,2';
  for (const raw of ['', '\n1,2', '1,2\r', '1,2\n3,4', '1,"x', '1,2\0', '1', '1,2,3'])
    assert.throws(() => replaceRecord(source, run(source), 2, raw));
  assert.throws(() => replaceRecord(source, run(source), 123, 'a,b'), {code:'record'});
  assert.throws(() => parseEdit('a,b','unknown'), {code:'delimiter'});
});

test('correcting a BOM-prefixed header does not remove the BOM', () => {
  const s = '\uFEFFid,id\nx,y';
  const fixed = replaceRecord(s, run(s), 1, 'id,title');
  assert.equal(fixed, '\uFEFFid,title\nx,y');
  assert.equal(run(fixed).errors, 0);
});

test('fixing the sample one row at a time removes all three errors', () => {
  let s = readFileSync(path.join(root,'example.csv'), 'utf8');
  for (const [line, raw, left] of [[4, 'B-215,Notebook refill,10,5019', 2], [5,'C-105,Desk lamp,5,5019',1], [7,'D-510,File folder,48,5019',0]]) {
    s = replaceRecord(s, run(s,{key:1}), line, raw);
    assert.equal(run(s,{key:1}).errors, left);
  }
  assert.equal(run(s,{key:1}).warnings, 2);
});

test('CSV and JSON reports omit raw cells and header names, including formulas', () => {
  const r = run('private_header,id\n=2+2,person\n,person', {key:2,required:[1]});
  assert.doesNotMatch(JSON.stringify(r) + issueCsv(r), /private_header|person|=2\+2/);
  assert.match(issueCsv(r), /error,sameKey,1,3,2,2,,,/);
  assert.match(issueCsv(r), /error,requiredValue,1,3,1/);
  assert.equal(issueCsv(run('id,name\n1,x')).trim().split('\n').length, 1);
});

test('CSV report includes the full count and caps examples', () => {
  const csv = issueCsv(run('id,name\n' + '1,\n'.repeat(80), {required:[2]}));
  assert.equal(csv.trim().split('\r\n').length, 51);
  assert.match(csv, /requiredValue,80,2,2/);
});

test('CLI handles required columns, explicit formats and invalid values', () => {
  const csv = cli('--require','1,2','--format','csv');
  assert.equal(csv.status, 1);
  assert.match(csv.stdout, /requiredValue,1,7,1/);
  assert.deepEqual(JSON.parse(cli('--require','3,2','--format','json').stdout).required,[2,3]);
  for (const args of [['--require','2,'],['--require','5'],['--require','0'],['--format','html']])
    assert.equal(cli(...args).status,2);
});

test('portable build has a license, inline resources and matching CSP digests', () => {
  const html = build();
  assert.equal(build(), html);
  assert.match(html, /MIT License/);
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|rel="stylesheet"|unsafe-inline/);
  for (const tag of ['style','script']) {
    const body = html.split('<' + tag + '>')[1].split('</' + tag + '>')[0];
    const digest = createHash('sha256').update(body).digest('base64');
    assert.ok(html.includes(tag + "-src 'sha256-" + digest + "'"));
    if (tag === 'script') new Script(body);
  }
});

test('built-in example stays in sync with the sample file', () => {
  const js = readFileSync(path.join(root, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
  const sample = readFileSync(path.join(root, 'example.csv'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(js.match(/const example = \x60([^\x60]+)\x60/)[1], sample);
});
