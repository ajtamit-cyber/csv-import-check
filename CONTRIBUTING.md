# Help improve CSV Import Check

[Report a bug or share feedback](https://github.com/ajtamit-cyber/csv-import-check/issues/new/choose) in English or Hindi. Tell us about the import you attempted, where it went wrong and what you expected. For example, a header might contain a comma in a semicolon-separated file.

All issues are public. Use made-up rows. Keep original files, edited copies, real identifiers and personal information private. Please check for an existing issue before opening a new one.

## Test a change

Use Node.js 22 or 24. No package installation is needed.

```sh
node --check app.js
node --test
node build.js
```

1. Open `dist/csv-import-check.html` and try the example. Expect three errors and two warnings.
2. Change the duplicate ID on line 4 to `A-123`. Verify the new count is two errors. Save the edited copy and reopen it with the first column selected as the ID.
3. Start the example again, repeat the change, then undo it. Verify three errors return.
4. Paste the following fictional data. Select the second column under **Required columns** and check that the missing value on line 2 is flagged.

```text
id;name, city
1;
2;Delhi
3;जयपुर
```

5. Check both languages, keyboard focus and small screens. Confirm CSV and JSON reports omit cell values. The edited copy should include your changes and preserve untouched rows.

## Send a patch

Keep each change focused. For parser fixes, include a small regression test and check both interfaces. Add English and Hindi text for new controls. Never put input records into issue reports or submit generated files from `dist/`. The repository runs the checks above on pushes to main and pull requests.
