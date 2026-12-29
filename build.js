'use strict';

// Produce a portable HTML file from an explicit list of local inputs.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

function read(name) {
  return fs.readFileSync(path.join(__dirname, name), 'utf8').replace(/\r\n?/g, '\n');
}

function policyHash(text) {
  return "'sha256-" + createHash('sha256').update(text).digest('base64') + "'";
}

function build() {
  const style = read('style.css');
  const script = read('check.js') + '\n' + read('app.js');
  const license = read('LICENSE');
  if (/<\/script/i.test(script) || /<\/style/i.test(style) || license.includes('-->'))
    throw new Error('Unsafe inline content');
  const output = read('index.html')
    .replace('<!-- license -->', () => '<!--\n' + license + '-->')
    .replace("script-src 'self'", 'script-src ' + policyHash(script))
    .replace("style-src 'self'", 'style-src ' + policyHash(style))
    .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + style + '</style>')
    .replace(/  <script defer src="(check|app)\.js"><\/script>\n/g, '')
    .replace('</body>', () => '<script>' + script + '</script>\n</body>');
  if (/<script[^>]+src=|<link rel="stylesheet"|script-src 'self'|style-src 'self'/.test(output)
      || !output.includes(license)) throw new Error('Incomplete portable build');
  return output;
}

module.exports = build;
if (require.main === module) {
  const page = build();
  const dir = path.join(__dirname, 'dist');
  fs.mkdirSync(dir, {recursive:true});
  fs.writeFileSync(path.join(dir, 'csv-import-check.html'), page, 'utf8');
  console.log('Built dist/csv-import-check.html');
}
