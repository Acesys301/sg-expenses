# Mai Expense Tracker

Installable web app (PWA) for LTA & Star Gaming petty cash. It saves every expense to Google Sheets and every receipt to Google Drive, and it works offline.

**App:** <https://acesys301.github.io/mai-expense-tracker/> · **First-time setup:** [SETUP.md](SETUP.md)

## Screens

| Tab | What you do there |
| --- | --- |
| Home | This month's total for each currency (LAK, THB, USD, never mixed), monthly budget bar, spending by category, latest expenses |
| Add | Amount with quick buttons, currency, category, description, date, Ref No, entity (LTA / SGC / Shared), exchange rate, remark, up to 8 receipt photos or PDFs, ✨ Read receipt with Google AI |
| Expenses | The month's expenses by day, search and filters, edit ✎, delete ×, open receipts, export PDF or Excel for this month, last month, this year or any dates |
| Settings | Google sign-in, budget, exchange rates, categories, Google AI key, Maiphaeng's history on/off, Drive links, backup and restore |

Use ‹ and › at the top to move between months.

## Where the data lives

| What | Where |
| --- | --- |
| Expenses | "Monthly Expenses 2026-2027" → tab **Expense Log** (A Date · B Description · C Ref No · D Category · E Amount · F Currency · G THB per unit · H Amount THB · I Entity · J Remark · K Added at · L Receipt links · M App ID) |
| Categories | same file → tab **Expense Categories** (A Name · B Keywords) |
| Exchange rates | same file → tab **Setup**, C4 (1 USD = THB) and C5 (1 THB = LAK) |
| Monthly budget | same file → tab **Setup**, C7 (LAK) |
| Receipts | Drive → Accounting/Receipts/YYYY-MM |
| Maiphaeng's history | "Petty cash tracking 2026", tabs Feb-26 to December-26 (read only) |

Deleting an expense blanks its row. Its receipt file stays in Drive.

## How it works

- Plain HTML, CSS and JavaScript (`index.html`, `style.css`, `app.js`). No build step.
- Google Identity Services gives the app a sign-in token; the app calls the Sheets and Drive APIs directly from the browser. Nothing goes through any other server.
- `sw.js` caches the app so it opens offline. New and changed expenses wait in the device's storage (receipts in IndexedDB) and sync when online.
- The Client ID and the Google AI key are stored only in each device's browser storage, never in this repository.
- `claude-artifact/` is the earlier version that runs inside Claude.

## Releasing a change

Edit the files, bump `VERSION` in `app.js` and in `sw.js`, then push to `main`. GitHub Pages publishes it in about a minute. Phones get it the next time the app is fully closed and opened again.
