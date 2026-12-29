'use strict';

const $ = id => document.getElementById(id);
const example = `item_id,description,quantity,store_code
A-102,"Notebook, blue",24,0042
B-210,Pen set,16,0042
A-102,Notebook refill,10,5019
C-105,Desk lamp,5
D-516,Desk mat,20,5027
,File folder,48,5019
E-710,Paper clips,250,5027
`;

const hi = {
  title: 'इम्पोर्ट से पहले CSV जाँचें।',
  intro: 'हर पंक्ति के कॉलम, डुप्लिकेट ID और Excel में बदल सकने वाले नंबरों की जाँच करें।',
  source: 'आपका डेटा', clear: 'साफ़ करें', drop: 'फ़ाइल चुनें या यहाँ छोड़ें',
  sizeHint: 'CSV या TSV · UTF-8 · अधिकतम 5 MiB', paste: 'डेटा पेस्ट करें',
  example: 'उदाहरण देखें', pasteLabel: 'कॉलम के नाम सहित टेबल पेस्ट करें', run: 'पेस्ट किया डेटा जाँचें',
  delimiter: 'कॉलम का विभाजक', auto: 'अपने आप पहचानें', comma: 'अल्पविराम (,)',
  semicolon: 'अर्धविराम (;)', tab: 'टैब', pipe: 'पाइप (|)', key: 'यूनिक ID का कॉलम',
  skip: 'ID की जाँच छोड़ें', keyHint: 'खाली और डुप्लिकेट ID खोजने के लिए कॉलम चुनें।',
  results: 'जाँच के नतीजे', save: 'JSON रिपोर्ट सेव करें ↓', emptyTitle: 'जाँच शुरू करें',
  emptyHint: 'फ़ाइल खोलें या उदाहरण देखें। जिन पंक्तियों में गड़बड़ी होगी, वे यहाँ दिखेंगी।',
  note: 'लाइन नंबर मूल टेक्स्ट फ़ाइल के हैं। रिपोर्ट में हर समस्या के अधिकतम 50 उदाहरण आते हैं। सेल का डेटा शामिल नहीं होता।',
  privacy: 'फ़ाइल इसी डिवाइस पर रहती है। इसे अपलोड या बदला नहीं जाता।'
};
const en = {};
for (const element of document.querySelectorAll('[data-t]')) en[element.dataset.t] = element.textContent;
let hindi = false, source = null, report = null, serial = 0;
const t = (english, translation) => hindi ? translation : english;
const label = code => (hindi ? hi : en)[code];

function message(code) {
  return {
    size: t('Use a file up to 5 MiB.', 'अधिकतम 5 MiB की फ़ाइल चुनें।'),
    encoding: t('Save as UTF-8 CSV and try again.', 'UTF-8 CSV में सेव करके फिर से जाँचें।'),
    empty: t('No records found. Include a header row.', 'कोई डेटा नहीं मिला। कॉलम के नाम शामिल करें।'),
    columns: t('The limit is 1,024 columns.', 'अधिकतम 1,024 कॉलम रख सकते हैं।'),
    records: t('The limit is 100,000 records including the header.', 'शीर्षक सहित अधिकतम 1,00,000 रिकॉर्ड रख सकते हैं।'),
    quote: t('Unexpected quote. Quote the entire field.', 'गलत जगह पर उद्धरण चिह्न है। पूरे सेल को उद्धरण चिह्नों में रखें।'),
    afterQuote: t('Unexpected text after closing quote. Check the separator.', 'अंतिम उद्धरण चिह्न के बाद अतिरिक्त टेक्स्ट है। विभाजक जाँचें।'),
    unclosed: t('A quoted field has no closing quote.', 'सेल में अंतिम उद्धरण चिह्न नहीं है।'),
    many: t('Choose one file at a time.', 'एक बार में एक फ़ाइल चुनें।'),
    file: t('Could not read the file. Choose it again.', 'फ़ाइल खुल नहीं पाई। दोबारा चुनें।')
  }[code] || t('Check the input and try again.', 'डेटा जाँचकर फिर कोशिश करें।');
}

function advice(code) {
  return {
    blankHeader: [t('Missing column name', 'कॉलम का नाम खाली है'), t('Give each column a name.', 'हर कॉलम का नाम लिखें।')],
    sameHeader: [t('Repeated column name', 'कॉलम का नाम दोहराया गया है'), t('Use distinct names. Case and outer spaces are ignored.', 'अलग नाम दें। बड़े और छोटे अक्षर और किनारों की खाली जगह अनदेखी होती है।')],
    width: [t('Unexpected column count', 'कॉलम की संख्या अलग है'), t('Check for missing cells or separators inside unquoted text.', 'खाली सेल या टेक्स्ट के बीच में आए विभाजक की जाँच करें।')],
    missingKey: [t('Missing ID', 'ID खाली है'), t('Fill in the selected ID field.', 'चुने गए कॉलम में ID भरें।')],
    sameKey: [t('Duplicate ID', 'डुप्लिकेट ID'), t('Compare the indicated lines before deciding which ID to change.', 'ID बदलने से पहले बताई गई लाइनों को मिलाएँ।')],
    zero: [t('Leading zeros', 'शुरुआती शून्य'), t('Import as text if the zeros must be preserved.', 'शुरुआत के शून्य रखने के लिए कॉलम को टेक्स्ट के रूप में इम्पोर्ट करें।')],
    precision: [t('Long number', 'लंबा नंबर'), t('Import identifiers of 16 or more digits as text to keep every digit.', '16 या अधिक अंकों की ID को टेक्स्ट के रूप में इम्पोर्ट करें।')],
    noRows: [t('Only a header', 'सिर्फ़ शीर्षक है'), t('Add data below the column names.', 'कॉलम के नाम के नीचे डेटा जोड़ें।')],
    oneColumn: [t('Only one column', 'सिर्फ़ एक कॉलम है'), t('If you expected more columns, change the separator.', 'अगर और कॉलम होने चाहिए तो विभाजक बदलें।')]
  }[code];
}

function locationText(entry) {
  const parts = [];
  if (entry.line) parts.push(t('Line ', 'लाइन ') + entry.line);
  if (entry.column) parts.push(t('Column ', 'कॉलम ') + entry.column);
  if (entry.firstColumn) parts.push(t('First seen in column ', 'पहली बार कॉलम ') + entry.firstColumn);
  if (entry.firstLine) parts.push(t('First seen on line ', 'पहली बार लाइन ') + entry.firstLine);
  if (entry.actual) parts.push(t('Expected ', 'अपेक्षित ') + entry.expected + t(', found ', ', मिले ') + entry.actual);
  return parts.join(' · ');
}

function part(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function draw() {
  const key = Number($('key').value);
  $('empty').hidden = Boolean(source);
  $('clear').hidden = !source && !$('paste').value;
  $('filename').textContent = source?.name || (source?.pasted ? t('Pasted data', 'पेस्ट किया डेटा') : label('drop'));
  $('metrics').replaceChildren();
  $('groups').replaceChildren();
  $('status').textContent = '';
  $('status').className = '';
  $('key').replaceChildren(new Option(label('skip'), '0'));
  $('key').disabled = $('export').hidden = $('note').hidden = $('metrics').hidden = true;
  report = null;
  if (!source) return;
  if (source.loading) {
    $('status').textContent = t('Reading file…', 'फ़ाइल खुल रही है…');
    return;
  }
  let result;
  try {
    if (source.error) throw source.error;
    result = CsvCheck.inspect(source.text, {delimiter: $('delimiter').value, key});
  } catch (err) {
    $('status').className = 'bad';
    $('status').textContent = [locationText(err), message(err.code)].filter(Boolean).join(' — ');
    return;
  }
  report = result.report;
  result.headers.forEach((name, i) => {
    const short = name.length > 65 ? name.slice(0, 64) + '…' : name;
    $('key').add(new Option((i + 1) + ' · ' + (short.trim() || '—'), String(i + 1)));
  });
  $('key').value = String(key);
  $('key').disabled = $('export').hidden = $('note').hidden = $('metrics').hidden = false;
  const ok = !report.errors && !report.warnings;
  $('status').className = ok ? 'good' : '';
  const status = ok ? t('No issues found', 'कोई गड़बड़ी नहीं मिली') : t('Check complete', 'जाँच पूरी हुई');
  $('status').textContent = status + ' · ' + label(report.delimiter) + (key ? '' : t(' · ID check off', ' · ID की जाँच बंद'));
  for (const [name, value, level] of [
    [t('Data rows', 'पंक्तियाँ'), report.rows], [t('Columns', 'कॉलम'), report.columns],
    [t('Errors', 'त्रुटियाँ'), report.errors, 'error'], [t('Warnings', 'चेतावनियाँ'), report.warnings, 'warning']
  ]) {
    const metric = part('div', '');
    if (level && value) metric.className = level;
    metric.append(part('b', value), part('span', name));
    $('metrics').append(metric);
  }
  report.groups.forEach((group, i) => {
    const [title, hint] = advice(group.code);
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    details.className = group.severity;
    details.open = i === 0;
    summary.append(part('strong', group.count), title, ' · ', group.severity === 'error' ? t('Error', 'त्रुटि') : t('Warning', 'चेतावनी'));
    const ul = document.createElement('ul');
    for (const item of group.examples) ul.append(part('li', locationText(item)));
    details.append(summary, part('p', hint), ul);
    if (group.count > group.examples.length) details.append(part('p', t('First 50 examples shown.', 'पहले 50 उदाहरण दिखाए गए हैं।')));
    $('groups').append(details);
  });
}

function reset(next) {
  serial++;
  source = next;
  $('key').value = '0';
  $('delimiter').value = 'auto';
  $('paste').value = '';
  $('pasteBox').hidden = true;
  $('togglePaste').setAttribute('aria-expanded', 'false');
  draw();
}
async function openFiles(files) {
  if (!files.length) return;
  const file = files[0];
  const multiple = files.length > 1;
  $('file').value = '';
  reset({name: file.name, loading: true});
  const id = serial;
  try {
    if (multiple) throw new CsvCheck.Problem('many');
    if (file.size > CsvCheck.limits.bytes) throw new CsvCheck.Problem('size');
    const bytes = await file.arrayBuffer();
    if (id !== serial) return;
    source = {name: file.name, text: CsvCheck.decode(bytes)};
  } catch (error) {
    if (id !== serial) return;
    source = {name: file.name, error};
  }
  draw();
}
$('file').onchange = () => openFiles($('file').files);
$('drop').onclick = () => $('file').click();
$('drop').ondragover = event => { event.preventDefault(); $('drop').classList.add('over'); };
$('drop').ondragleave = () => $('drop').classList.remove('over');
$('drop').ondrop = event => {
  event.preventDefault();
  $('drop').classList.remove('over');
  openFiles(event.dataTransfer.files);
};
$('togglePaste').onclick = () => {
  $('pasteBox').hidden = !$('pasteBox').hidden;
  $('togglePaste').setAttribute('aria-expanded', String(!$('pasteBox').hidden));
  if (!$('pasteBox').hidden) $('paste').focus();
};
$('paste').oninput = () => { $('clear').hidden = !source && !$('paste').value; };
$('run').onclick = () => {
  const text = $('paste').value;
  reset({text, pasted: true});
  $('paste').value = text;
  $('togglePaste').focus();
};
$('example').onclick = () => {
  reset({name: 'example.csv', text: example});
  $('key').value = '1';
  draw();
};
$('clear').onclick = () => { reset(null); $('drop').focus(); };
$('key').onchange = draw;
$('delimiter').onchange = () => { $('key').value = '0'; draw(); };
$('language').onclick = () => {
  hindi = !hindi;
  document.documentElement.lang = t('en', 'hi');
  $('language').lang = t('hi', 'en');
  $('language').textContent = t('हिंदी', 'English');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = label(el.dataset.t);
  draw();
};
$('export').onclick = () => {
  if (!report) return;
  const link = document.createElement('a');
  link.download = 'csv-check.json';
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {type: 'application/json'}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
};
reset(null);
