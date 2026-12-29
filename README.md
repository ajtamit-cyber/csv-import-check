# CSV Import Check

Find spreadsheet import problems before they turn into missing IDs or shifted columns. Open a CSV or TSV file, choose an optional ID column, and see the exact lines to review. Checks run locally in English or Hindi.

**[Download the source ZIP](https://github.com/ajtamit-cyber/csv-import-check/archive/refs/heads/main.zip)** · [हिंदी में निर्देश](#hindi) · [Report a bug](https://github.com/ajtamit-cyber/csv-import-check/issues)

## Try it in a browser

1. Extract the ZIP and open `index.html` in a recent browser. Keep the extracted files together.
2. Click **Try an example**. The example selects the first column for the ID check.
3. Expand a result to see the relevant lines. Change the source in your own editor, then load the revised file.
4. To check your data, choose a UTF-8 file, drop it on the input area or paste a table with column names. For duplicate detection, select **Unique ID column** after loading the file.

If your browser restricts scripts in local files, open a terminal in the extracted folder and run `python -m http.server 8000 --bind 127.0.0.1` with Python 3. Open `http://127.0.0.1:8000/` and stop the server with Ctrl+C when done. Keep personal CSV files outside that folder.

The included [sample](example.csv) has seven data rows. It produces the following results when checking column 1.

| Line | Finding | What to check |
| --- | --- | --- |
| 2 and 3 | The store code starts with zeros | Import the column as text if every digit matters. |
| 4 | The item ID also occurs on line 2 | Check whether the second item needs a different ID. |
| 5 | Three fields instead of four | Add the missing store code or an empty final field. |
| 7 | Empty item ID | Look up the ID before import. |

**Privacy.** The browser tool has no remote dependencies, analytics or upload endpoint. It reads your input in memory and leaves the original file alone. **Clear** resets the page. The optional JSON report includes issue types, counts, positions and column numbers. It omits file names, column names and cell contents. Review the report before sharing it.

<a id="hindi"></a>
## हिंदी में निर्देश

ZIP डाउनलोड करके उसे निकालें। फ़ोल्डर में `index.html` खोलें और ऊपर **हिंदी** चुनें। **उदाहरण देखें** से पहले नमूना जाँच सकते हैं।

- अपनी CSV फ़ाइल खोलें या कॉलम के नाम समेत डेटा पेस्ट करें।
- अगर कॉलम सही नहीं दिख रहे हैं, तो विभाजक बदलें। इसके बाद यूनिक ID का कॉलम चुनें।
- हर त्रुटि पर क्लिक करके लाइन नंबर देखें। मूल फ़ाइल में सुधार करने के बाद दोबारा जाँचें।
- डेटा इसी डिवाइस पर रहता है। JSON रिपोर्ट में सेल का डेटा या फ़ाइल का नाम नहीं आता।

## Use from a terminal

Use Node.js 20 or newer. There are no packages to install.

```sh
node check.js example.csv --key 1
node check.js example.csv --delimiter comma
node --test
```

`--key` is a one-based column number. Omit it to skip ID checks. `--delimiter` accepts `auto`, `comma`, `semicolon`, `tab` or `pipe`. The CLI writes the report to standard output. It returns 0 for a completed check with no errors, 1 for data errors, and 2 for reading, parsing, limit or argument failures. Warnings alone return 0. The example deliberately returns 1.

## What the checker assumes

- UTF-8, up to 5 MiB, 1,024 columns and 100,000 nonempty records including the header. Save spreadsheets as CSV first.
- The first nonempty record contains column names. Automatic detection picks the most frequent supported separator outside its quoted fields. Ties favor comma, semicolon, tab and pipe in that order. You can override this.
- Two double quotes inside a quoted field represent one literal quote. Quoted fields may span lines. Malformed quoting stops the check. Locations use physical line numbers starting at 1.
- Header comparisons ignore case and surrounding spaces. ID comparisons trim surrounding spaces and preserve case. Rows of the wrong width count as errors and skip the ID and number checks.
- A single column, a header with no rows, leading zeros and digit strings of 16 or more digits trigger warnings. The checker does not validate dates, interpret formulas, sanitize input or guarantee compatibility with a specific importer.
- Each issue type lists its first 50 examples. The counts cover the whole file.

## Contributing

Run `node --test` before submitting changes. For a bug report, include the separator, the ID column, expected output and a short **fictional** sample. Keep real customer, payroll and inventory records out of issues and commits.

Maintained by [@ajtamit-cyber](https://github.com/ajtamit-cyber). Released under the [MIT License](LICENSE).
