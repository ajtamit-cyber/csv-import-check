# Changelog

## [1.0.0](https://github.com/ajtamit-cyber/csv-import-check/releases/tag/v1.0.0) · 2026-12-29

First packaged release for browsers and the Node.js command line.

### Added

- A single-file HTML download with English and Hindi controls and a built-in practice file.
- Optional required columns in the browser and `--require` in the CLI.
- A row editor with duplicate comparison, immediate rechecking, five undo steps and a separate edited copy.
- CSV issue reports alongside JSON. Both omit cell values.
- Automated test and build checks on Windows and Linux, with forms for bugs and feedback.

### Fixed

- Separator detection compares up to 12 records to handle punctuation in headings.
- Selecting a separator before loading data now keeps that selection.
- The file decoder retains a UTF-8 BOM so it survives a round trip through the editor.
