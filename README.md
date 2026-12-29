# CSV Import Check

[![Checks](https://github.com/ajtamit-cyber/csv-import-check/actions/workflows/test.yml/badge.svg)](https://github.com/ajtamit-cyber/csv-import-check/actions/workflows/test.yml)

**[Open the CSV checker](https://ajtamit-cyber.github.io/csv-import-check/)** · **[Try the sample](https://ajtamit-cyber.github.io/csv-import-check/#demo)** · **[हिंदी में आज़माएँ](https://ajtamit-cyber.github.io/csv-import-check/#demo-hi)**

Find missing values, duplicate IDs and shifted columns before importing a CSV or TSV file. Review flagged rows and save an edited copy. Your data stays in the browser. No account is required to use the tool.

[![CSV Import Check sample with repeated ID A-102 on lines 2 and 4](preview.png)](https://ajtamit-cyber.github.io/csv-import-check/#demo)

**Can you fix line 4?** In the [seven-row example](https://ajtamit-cyber.github.io/csv-import-check/#demo), change the repeated ID to `A-123` and run the check again. [Tell us where you got stuck](https://github.com/ajtamit-cyber/csv-import-check/issues/1). English and Hindi feedback are both welcome. Use fictional examples in public comments.

**[Download the offline app](https://github.com/ajtamit-cyber/csv-import-check/releases/latest/download/csv-import-check.html)** · [हिंदी में निर्देश](#hindi) · [All releases](https://github.com/ajtamit-cyber/csv-import-check/releases) · [Report a bug or give feedback](https://github.com/ajtamit-cyber/csv-import-check/issues/new/choose)

## Try it in a browser

1. Open the downloaded `csv-import-check.html` in a recent browser. The single file contains the app, styles and example. If you downloaded the source ZIP instead, extract it and open `index.html` with the other files beside it.
2. Choose **Try an example**. The example checks the first column for missing or repeated IDs.
3. In **Duplicate ID**, click **Review** on line 4. Compare the earlier row, replace the sample ID with `A-123` and choose **Apply and recheck**. The error count drops from three to two.
4. Use **Undo last edit** to step back through at most five edits. Use **Save edited copy** to download your data with the changes. Loading another file, checking a new paste, trying the example, clearing or closing the page discards edits.
5. For your own data, open a UTF-8 file or paste a table including the header. Choose **Unique ID column** and tick any other **Required columns**. If the separator looks wrong, select it manually and set your column rules again.

If your browser restricts scripts in local files, open a terminal in the extracted folder and run `python -m http.server 8000 --bind 127.0.0.1` with Python 3. Open `http://127.0.0.1:8000/` and stop the server with Ctrl+C when done. Keep personal CSV files outside that folder.

The included [sample](example.csv) has seven data rows. It produces the following results when checking column 1.

| Line | Finding | What to check |
| --- | --- | --- |
| 2 and 3 | The store code starts with zeros | Import the column as text if every digit matters. |
| 4 | The item ID also occurs on line 2 | Check whether the second item needs a different ID. |
| 5 | Three fields instead of four | Add the missing store code or an empty final field. |
| 7 | Empty item ID | Look up the ID before import. |

## Which download should I use?

| Download | Contents |
| --- | --- |
| Edited copy | All input records including your changes. Save under a new name and keep it private. |
| CSV report | One line per example with issue codes, counts and positions. Each row repeats its group's total. |
| JSON report | The same issue groups plus check settings, totals and structured examples. |

**Privacy.** The app reads input in memory. There are no uploads, tracking scripts or remote dependencies. Both reports omit file names, column names and cell values. Check any report before sharing it. The feedback link opens a public GitHub form without attaching data.

**Editing limits.** Short rows show extra empty fields at the end. Check the position of each value before applying changes. If a row is too wide or the header has over 32 columns, edit the whole record as delimited text. The editor requires exactly one record matching the header width. Quoting and embedded line breaks can be normalized in edited records. Other records remain untouched. The browser preserves the UTF-8 BOM of an uploaded file. A pasted table may already have normalized line breaks. The editor keeps the separator fixed after an edit.

<a id="hindi"></a>
## हिंदी में निर्देश

[बिना डाउनलोड किए नमूना खोलें](https://ajtamit-cyber.github.io/csv-import-check/#demo-hi) और [बताएँ कि कौन-सा कदम मुश्किल लगा](https://github.com/ajtamit-cyber/csv-import-check/issues/1)। फ़ाइल आपके ब्राउज़र में रहती है। सार्वजनिक टिप्पणी में असली डेटा न दें।

[ऑफ़लाइन ऐप डाउनलोड करें](https://github.com/ajtamit-cyber/csv-import-check/releases/latest/download/csv-import-check.html)। ब्राउज़र में `csv-import-check.html` खोलें और ऊपर **हिंदी** चुनें। **उदाहरण देखें** से शुरुआत करें।

- अपनी CSV फ़ाइल खोलें या कॉलम के नाम समेत डेटा पेस्ट करें।
- अगर कॉलम सही नहीं दिख रहे हैं, तो विभाजक बदलें। इसके बाद यूनिक ID का कॉलम चुनें।
- **ज़रूरी कॉलम** में उन कॉलम को चुनें जिनके सेल खाली नहीं रहने चाहिए।
- नमूने की लाइन 4 पर **देखें** दबाएँ और ID को `A-123` में बदलें। **बदलें और फिर जाँचें** दबाने पर त्रुटियाँ तीन से दो हो जाएँगी।
- पिछले पाँच बदलाव वापस ले सकते हैं। नई फ़ाइल खोलने या पेज बंद करने से पहले **बदली हुई कॉपी सेव करें** दबाएँ। इस कॉपी में पूरा डेटा होता है।
- CSV और JSON रिपोर्ट में सेल का डेटा या फ़ाइल का नाम नहीं आता। [सुझाव देते समय](https://github.com/ajtamit-cyber/csv-import-check/issues/new/choose) सिर्फ़ काल्पनिक उदाहरण दें।

## Use from a terminal

Use Node.js 22 or 24. There are no packages to install.

```sh
node check.js example.csv --key 1
node check.js example.csv --require 1,3 --delimiter comma --format csv
node --test
node build.js
```

`--key` takes one column number and `--require` takes a comma-separated list. Numbers start at 1. Both checks are optional. The key column already requires a value. `--delimiter` accepts `auto`, `comma`, `semicolon`, `tab` or `pipe`. `--format` accepts `json` (default) or `csv`.

The CLI writes the report to standard output. It returns 0 for no errors, 1 for data errors and 2 for reading, parsing, limit or argument failures. Warnings alone return 0. The sample deliberately returns 1. `node build.js` creates the standalone app at `dist/csv-import-check.html`.

## What the checker assumes

- UTF-8, up to 5 MiB, 1,024 columns and 100,000 nonempty records including the header. Save spreadsheets as CSV first.
- The first nonempty record contains column names. Detection checks up to 12 records and favors a separator that occurs consistently outside quotes. Ties favor more occurrences in the header, then comma, semicolon, tab and pipe in that order. You can override this.
- Two double quotes inside a quoted field represent one literal quote. Quoted fields may span lines. Malformed quoting stops the check. Locations use physical line numbers starting at 1.
- Header comparisons ignore case and surrounding spaces. ID comparisons trim surrounding spaces and preserve case. Required fields containing only spaces count as blank. Rows of the wrong width count as errors and skip the cell checks.
- A single column, a header with no rows, leading zeros and digit strings of 16 or more digits trigger warnings. The checker does not validate dates, interpret formulas, sanitize input or guarantee compatibility with a specific importer.
- Each issue type lists its first 50 examples. The counts cover the whole file.

## Contributing

See the [contributing guide](CONTRIBUTING.md) for test steps and the [changelog](CHANGELOG.md) for release history. Please use fictional records in public reports.

Maintained by [@ajtamit-cyber](https://github.com/ajtamit-cyber). Released under the [MIT License](LICENSE).
