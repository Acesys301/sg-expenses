# Expense tracker

Petty cash expense tracker for LTA & Star Gaming. Expenses, receipts and categories are saved in Google Drive.

The app is a single page, `index.html`. It runs as a Claude artifact:
https://claude.ai/artifact/ShFYDrkXzvYaEceckG5QRc

## Screens

- **Expenses**: go month by month and filter by entity, category or search. Add, edit or delete an expense, with a receipt photo or PDF.
- **Reports**: totals by category and by month, plus a month by category table. Copy the report, or download it as Excel or PDF.
- **Categories**: add or remove categories, with keywords so the form can pick one from the description.
- **Settings**: USD→THB and THB→LAK rates, default currency and entity for new expenses, and links to the Drive files.

## Where the data lives (Google Drive)

| What | Where |
| --- | --- |
| New expenses | "Monthly Expenses 2026-2027", tab **Expense Log** (A Date · B Description · C Ref No · D Category · E Amount · F Currency · G THB per unit · H Amount THB · I Entity · J Remark · K Added at · L Receipt link) |
| Categories | same file, tab **Expense Categories** (A Name · B Keywords) |
| Rates | same file, tab **Setup**, C4 (USD→THB) and C5 (THB→LAK) |
| Receipts | Accounting/Receipts/YYYY-MM |
| Maiphaeng's history (read only) | "Petty cash tracking 2026", tabs Feb-26 to December-26 |

Deleting an expense blanks its row in the Expense Log. Its receipt file stays in Drive.

## How it connects

The page uses the Claude artifact runtime (`window.claude.use("mcp")`) to call the viewer's Google Sheets and Google Drive connectors, and `window.claude.use("downloads")` to save Excel and PDF files. Opened outside claude.ai (for example from GitHub Pages or a local file), it shows the screens but cannot reach Drive.

## Updating

Edit `index.html`, then republish it to the artifact. The artifact declares these connector tools:
Google Sheets `get_values`, `append_values`, `update_values`; Google Drive `search_files`, `create_file`; plus `downloads`.
