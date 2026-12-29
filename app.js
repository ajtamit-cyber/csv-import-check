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
  tryDemo: 'नमूना CSV आज़माएँ', share: 'अपना सुझाव दें ↗',
  intro: 'खाली सेल और डुप्लिकेट ID खोजें। गड़बड़ी वाली पंक्ति सुधारें और नई कॉपी सेव करें।',
  source: 'आपका डेटा', clear: 'साफ़ करें', drop: 'फ़ाइल चुनें या यहाँ छोड़ें',
  sizeHint: 'CSV या TSV · UTF-8 · अधिकतम 5 MiB', paste: 'डेटा पेस्ट करें',
  example: 'उदाहरण देखें', pasteLabel: 'कॉलम के नाम सहित टेबल पेस्ट करें', run: 'पेस्ट किया डेटा जाँचें',
  delimiter: 'कॉलम का विभाजक', auto: 'अपने आप पहचानें', comma: 'अल्पविराम (,)',
  semicolon: 'अर्धविराम (;)', tab: 'टैब', pipe: 'पाइप (|)', key: 'यूनिक ID का कॉलम',
  skip: 'ID की जाँच छोड़ें', keyHint: 'खाली और डुप्लिकेट ID खोजने के लिए कॉलम चुनें।',
  results: 'जाँच के नतीजे', report: 'रिपोर्ट', emptyTitle: 'जाँच शुरू करें',
  required: 'ज़रूरी कॉलम', requiredHint: 'खाली सेल खोजने के लिए कॉलम चुनें। चुनी हुई ID की जाँच पहले से होती है।',
  copy: 'बदली हुई कॉपी सेव करें ↓', undo: 'पिछला बदलाव वापस लें',
  copyHint: 'इस कॉपी में आपका पूरा डेटा है। इम्पोर्ट करने से पहले बची हुई गलतियाँ जाँचें।',
  cancel: 'रद्द करें', apply: 'बदलें और फिर जाँचें', feedback: 'GitHub पर सुझाव दें ↗',
  emptyHint: 'फ़ाइल खोलें या उदाहरण देखें। जिन पंक्तियों में गड़बड़ी होगी, वे यहाँ दिखेंगी।',
  note: 'लाइन नंबर मौजूदा कॉपी के हैं। रिपोर्ट में हर समस्या के अधिकतम 50 उदाहरण आते हैं। सेल का डेटा शामिल नहीं होता।',
  privacy: 'डेटा इसी डिवाइस पर रहता है। मूल फ़ाइल नहीं बदलती।'
};
const en = {};
for (const element of document.querySelectorAll('[data-t]')) en[element.dataset.t] = element.textContent;
let hindi = false, source = null, report = null, serial = 0;
let headers = [], editing = null, editCount = 0;
const required = new Set(), historyStack = [];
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
    record: t('Enter one complete record without a trailing line break.', 'एक पूरी पंक्ति लिखें। अंत में नई लाइन न जोड़ें।'),
    width: t('Match the number of columns in the header.', 'कॉलम की संख्या शीर्षक के बराबर रखें।'),
    file: t('Could not read the file. Choose it again.', 'फ़ाइल खुल नहीं पाई। दोबारा चुनें।')
  }[code] || t('Check the input and try again.', 'डेटा जाँचकर फिर कोशिश करें।');
}

function advice(code) {
  return {
    blankHeader: [t('Missing column name', 'कॉलम का नाम खाली है'), t('Give each column a name.', 'हर कॉलम का नाम लिखें।')],
    sameHeader: [t('Repeated column name', 'कॉलम का नाम दोहराया गया है'), t('Use distinct names. Case and outer spaces are ignored.', 'अलग नाम दें। बड़े और छोटे अक्षर और किनारों की खाली जगह अनदेखी होती है।')],
    width: [t('Unexpected column count', 'कॉलम की संख्या अलग है'), t('Check for missing cells or separators inside unquoted text.', 'खाली सेल या टेक्स्ट के बीच में आए विभाजक की जाँच करें।')],
    missingKey: [t('Missing ID', 'ID खाली है'), t('Fill in the selected ID field.', 'चुने गए कॉलम में ID भरें।')],
    requiredValue: [t('Required value missing', 'ज़रूरी सेल खाली है'), t('Fill the blank cell or change which columns are required.', 'खाली सेल भरें या ज़रूरी कॉलम का चुनाव बदलें।')],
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
function renderChoices() {
  const key = Number($('key').value);
  $('requiredCount').textContent = report?.required.length ? '(' + report.required.length + ')' : '';
  if (!$('required').open || !report) return;
  const container = $('choices');
  const scroll = container.scrollTop;
  const focus = document.activeElement === document.body ? null : document.activeElement.id;
  container.replaceChildren();
  for (const option of $('key').options) {
    const n = Number(option.value);
    if (!n) continue;
    const item = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.id = 'require-' + n;
    box.checked = n === key || required.has(n);
    box.disabled = n === key;
    box.onchange = () => {
      if (box.checked) required.add(n);
      else required.delete(n);
      draw();
    };
    item.append(box, option.text);
    container.append(item);
  }
  container.scrollTop = scroll;
  if (focus?.startsWith('require-')) $(focus)?.focus({preventScroll:true});
}
$('required').ontoggle = renderChoices;

function draw() {
  const key = Number($('key').value);
  $('guide').hidden = true;
  $('empty').hidden = Boolean(source);
  $('clear').hidden = !source && !$('paste').value;
  $('filename').textContent = source?.name || (source?.pasted ? t('Pasted data', 'पेस्ट किया डेटा') : label('drop'));
  $('metrics').replaceChildren();
  $('groups').replaceChildren();
  $('status').textContent = '';
  $('status').className = '';
  $('key').replaceChildren(new Option(label('skip'), '0'));
  $('key').disabled = $('reports').hidden = $('note').hidden = $('metrics').hidden = $('required').hidden = true;
  $('changes').hidden = !editCount;
  $('copy').disabled = true;
  $('changeCount').textContent = t('Edits · ', 'बदलाव · ') + editCount;
  $('undo').hidden = !historyStack.length;
  headers = [];
  report = null;
  if (!source) return;
  if (source.loading) {
    $('status').textContent = t('Reading file…', 'फ़ाइल खुल रही है…');
    return;
  }
  let result;
  try {
    if (source.error) throw source.error;
    result = CsvCheck.inspect(source.text, {delimiter: $('delimiter').value, key, required:[...required]});
  } catch (err) {
    $('choices').replaceChildren();
    $('status').className = 'bad';
    $('status').textContent = [locationText(err), message(err.code)].filter(Boolean).join(' — ');
    return;
  }
  report = result.report;
  if (source.sample) {
    const demo = key === 1 && report.delimiter === 'comma';
    const duplicate = report.groups.some(group => group.code === 'sameKey');
    $('guide').hidden = false;
    $('guideTitle').textContent = demo && !duplicate && editCount
      ? t('No duplicate IDs detected', 'अब कोई डुप्लिकेट ID नहीं मिली')
      : t('Practice with seven sample rows', 'सात पंक्तियों वाले नमूने पर अभ्यास करें');
    $('guideText').textContent = demo && duplicate && !editCount
      ? t('Review line 4, change A-102 to A-123, then apply and recheck.', 'लाइन 4 पर देखें दबाएँ। A-102 को A-123 में बदलकर फिर जाँचें।')
      : t('Which step was confusing? Leave a public comment using only the sample.', 'कौन-सा कदम मुश्किल लगा? सार्वजनिक टिप्पणी में केवल नमूने की जानकारी दें।');
  }
  $('copy').disabled = false;
  headers = result.headers;
  headers.forEach((name, i) => {
    const short = name.length > 65 ? name.slice(0, 64) + '…' : name;
    $('key').add(new Option((i + 1) + ' · ' + (short.trim() || '—'), String(i + 1)));
  });
  $('key').value = String(key);
  $('key').disabled = $('reports').hidden = $('note').hidden = $('metrics').hidden = $('required').hidden = false;
  renderChoices();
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
    for (const item of group.examples) {
      const row = part('li', locationText(item));
      if (!['oneColumn', 'noRows'].includes(group.code)) {
        const edit = part('button', t('Review', 'देखें'));
        edit.className = 'edit';
        edit.setAttribute('aria-label', t('Review line ', 'लाइन देखें ') + item.line);
        edit.onclick = () => review(item, group.code);
        row.append(edit);
      }
      ul.append(row);
    }
    details.append(summary, part('p', hint), ul);
    if (group.count > group.examples.length) details.append(part('p', t('First 50 examples shown.', 'पहले 50 उदाहरण दिखाए गए हैं।')));
    $('groups').append(details);
  });
}

function reset(next) {
  serial++;
  historyStack.length = 0;
  editCount = 0;
  required.clear();
  $('choices').replaceChildren();
  $('required').open = false;
  source = next;
  $('key').value = '0';
  if (!next || next.sample) $('delimiter').value = 'auto';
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
function startDemo() {
  reset({name: 'example.csv', text: example, sample:true});
  $('key').value = '1';
  draw();
}
$('example').onclick = $('demoStart').onclick = () => {
  startDemo();
  $('guide').scrollIntoView({block:'nearest'});
};
$('clear').onclick = () => { reset(null); $('drop').focus(); };
$('key').onchange = draw;
$('delimiter').onchange = () => { $('key').value = '0'; required.clear(); draw(); };
$('language').onclick = () => {
  hindi = !hindi;
  document.documentElement.lang = t('en', 'hi');
  $('language').lang = t('hi', 'en');
  $('language').textContent = t('हिंदी', 'English');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = label(el.dataset.t);
  draw();
};
function review(item, code) {
  const record = CsvCheck.recordAt(source.text, report.delimiter, item.line);
  const rawMode = record.fields.length > report.columns || report.columns > 32;
  editing = {item, record, rawMode};
  const [title, hint] = advice(code);
  $('editTitle').textContent = t('Line ', 'लाइन ') + item.line + ' · ' + title;
  $('editHint').textContent = rawMode
    ? t('Edit one record using ', 'एक पंक्ति बदलें। विभाजक ') + label(report.delimiter) +
      t('. Expected columns · ', '। अपेक्षित कॉलम · ') + report.columns
    : hint;
  $('compare').hidden = !item.firstLine;
  if (item.firstLine) {
    const first = CsvCheck.recordAt(source.text, report.delimiter, item.firstLine);
    $('compare').textContent = t('Compare line ', 'तुलना के लिए लाइन ') + item.firstLine + '\n' + first.raw;
  }
  const names = rawMode ? [t('Record', 'पूरी पंक्ति')] : headers;
  names.forEach((name, i) => {
    const field = document.createElement('label');
    const pos = t('Column ', 'कॉलम ') + (i + 1);
    const isHeader = ['sameHeader','blankHeader'].includes(code);
    field.textContent = rawMode ? name : pos + (isHeader || !name ? '' : ' · ' + name.slice(0,100));
    const area = document.createElement('textarea');
    area.spellcheck = false;
    area.autocomplete = 'off';
    area.value = rawMode ? record.raw : record.fields[i] ?? '';
    area.rows = rawMode ? 5 : Math.min(4, area.value.split('\n').length);
    if (i === item.column - 1 || i >= record.fields.length) field.className = 'highlight';
    field.append(area);
    $('fields').append(field);
  });
  $('editor').showModal();
  const first = $('fields').querySelector('.highlight textarea') || $('fields').querySelector('textarea');
  first.focus();
}
function clearEditor() {
  $('fields').replaceChildren();
  $('compare').textContent = $('editError').textContent = '';
  editing = null;
}
$('editor').onclose = clearEditor;
$('cancel').onclick = () => $('editor').close();
$('apply').onclick = () => {
  const {record, item, rawMode} = editing;
  const values = Array.from($('fields').querySelectorAll('textarea'), el => el.value);
  try {
    if (rawMode ? record.raw.replace(/\r\n?/g, '\n') === values[0]
      : values.every((v, i) => v === record.fields[i]) && values.length === record.fields.length) {
      $('editor').close();
      return;
    }
    const raw = rawMode ? values[0] : CsvCheck.formatRecord(values, report.delimiter);
    const updated = CsvCheck.replaceRecord(source.text, report, item.line, raw);
    historyStack.push({text:source.text, delimiter:$('delimiter').value, detected:report.delimiter});
    if (historyStack.length > 5) historyStack.shift();
    editCount++;
    source.text = updated;
    // Pin the parsed dialect even if a header edit changes detection.
    $('delimiter').value = report.delimiter;
    if (source.pasted) $('paste').value = updated;
    $('editor').close();
    draw();
    $('undo').focus();
  } catch (err) {
    $('editError').textContent = message(err.code);
  }
};
$('undo').onclick = () => {
  const last = historyStack.pop();
  if (!last) return;
  source.text = last.text;
  if (source.pasted) $('paste').value = source.text;
  editCount--;
  if (report?.delimiter !== last.detected) {
    $('key').value = '0';
    required.clear();
  }
  $('delimiter').value = last.delimiter;
  draw();
};

function download(name, type, contents) {
  const link = document.createElement('a');
  link.download = name;
  link.href = URL.createObjectURL(new Blob([contents], {type}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
$('export').onclick = () => download('csv-check.json', 'application/json', JSON.stringify(report, null, 2));
$('exportCsv').onclick = () => download('csv-issues.csv', 'text/csv;charset=utf-8', CsvCheck.issueCsv(report));
$('copy').onclick = () => {
  const tab = report?.delimiter === 'tab';
  download(tab ? 'edited-copy.tsv' : 'edited-copy.csv', tab ? 'text/tab-separated-values' : 'text/csv', source.text);
};
reset(null);
// Deep links can only open the built-in sample on initial load.
if (location.hash === '#demo-hi') $('language').click();
if (location.hash === '#demo' || location.hash === '#demo-hi') startDemo();
