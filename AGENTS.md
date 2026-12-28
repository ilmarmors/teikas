# AGENTS.md

Teikas is a static Astro site (TypeScript and plain JS, no UI framework) publishing Pēteris Šmits' Latvian legends. Texts are in Latvian and German; the interface is in Latvian, German and English. Production base path: `/teikas/`.

## Commands

```sh
npm ci                        # Node 22, as in CI
npm run dev
npm run check                 # astro check (types)
npm run build                 # output in build/
npm test                      # build first: several tests read build/
```

- Before finishing a code change, run check, build and tests, in that order. CI runs the same steps on `main` with the live translation sheet; a failure in any of them blocks the deploy.
- `npm run test:data` and `npm run data:generate` need `.venv` with `openpyxl` and `latvian_legends_master_data.xlsx`, which are not in the repository. If they are missing, say so; do not work around it.

## Do not

- **Push to `main` without being asked.** Every push to `main` deploys the public site.
- **Hand-edit `teikas_json/`.** It is generated from the editorial workbook by `scripts/XLSXtoJSON.py`. Report data errors so they can be corrected in the workbook.
- **Rely on edits to `src/i18n/ui.json` for existing keys.** Each deploy overwrites them from a Google Sheet (`i18n:fetch`, then `i18n:generate`). Say which keys must also change in the sheet.
- Send test requests to the live Apps Script, GoatCounter or Google Sheet.
- Run `npm run map:generate` casually. It downloads data and overwrites published map files.

## Where things are

| Path | Contents |
|---|---|
| `src/lib/data.ts` | Loads, indexes and validates the corpus at build time; start here for data questions |
| `src/lib/` | Selection codec, person names, search, SEO |
| `src/layouts/BaseLayout.astro` | Shell of every page: theme, translation runtime, icons, analytics |
| `src/pages/teksti/` | Text browser and legend pages (`src/pages/teikas/` is the older version) |
| `src/pages/karte/`, `src/map/` | Map (MapLibre); the entry point is `src/map/main.ts` |
| `src/pages/dati/` | Data page: `#network` uses `src/network/`, `#overview` uses `src/ml-index/` |
| `src/pages/personas/`, `src/persons/` | Person browser |
| `scripts/feedback/` | Google Apps Script for feedback and private statistics; deployed by hand |

`src/scripts/map-page.ts` and `src/styles/map.css` are not imported anywhere. Do not fix map bugs there.

`src/network/` and `src/ml-index/` contain similar copies of the same modules. When you fix one, check the other.

## Rules the code depends on

- **IDs:** legend IDs are 9-digit strings: volume and chapter (4), subsection (2), number (3). Identify people and places by ID, never by name. Collector and narrator IDs are separate sets.
- **Unknown people and places** are missing metadata. Never turn them into a profile, network node or connection.
- **Selections in URLs:** build links with `selectionHref` and read them with `readSelection` and `decodeSelection` from `src/lib/selection.js`; never join raw IDs or read `?selection=` directly. Long selections go after the `#`, so they never reach the server. No parameter means the whole corpus; an empty or invalid one means no legends.
- **Names:** display with `formatPersonName`, sort with `comparePersonNames` (by surname).
- **Years:** use `legendYear`; do not parse years elsewhere.
- **Links:** include the base path and a trailing slash.

## Client code

- Escape every value placed in `innerHTML` or an attribute, translations included: they come from an external sheet.
- In JSON embedded in a page, escape `<` with `.replace(/</g, '\\u003c')`. The double backslash is required; with a single one the replacement does nothing.
- Provide every interface string in `lv`, `de` and `en`. Re-render script-generated text on the `ui-language-change` event.
- `localStorage` and `sessionStorage` can throw. Guard each access so the page still works without them.
- Use `history.replaceState` for continuous changes (zoom, pan, sliders) and `pushState` only for real navigation steps.

## Styles

Follow `docs/STYLE_GUIDE.md`. In short: use the existing colour tokens, support light and dark themes equally, use green for interaction and yellow only for pinned or selected items, and keep focus visible. Change a component where it is defined instead of adding another override to `polish.css`.

## Changes

- Keep diffs small. The code is densely formatted; do not reformat lines you are not changing.
- Add or update a test in `tests/` when behaviour changes. Prefer testing behaviour over matching source text.
- Check interface changes in a browser in all three languages, both themes and at a narrow width.

## Commit messages

- **Subject:** `<type>(<scope>): <imperative summary>`, at most 72 characters, without finding IDs. Types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `chore`. The scope is the area changed, such as `map`, `network`, `overview`, `texts`, `persons`, `selection`, `i18n`, `feedback`, `data`, `pages`, `styles`, `deps` or `agents`; omit it for a change that spans most of them.
- **Body:** a blank line, then one `- ` bullet per change saying what changed and why, wrapped at 72 columns, without finding IDs.
- **Audit fixes:** end the message with these trailers as the last paragraph:

  ```
  Audit-Run: 20261228-160243-264fa3e
  Audit-Findings: U10-F01, U03-F10
  ```

  `Audit-Run` is the folder name in `.review/runs/`. `Audit-Findings` lists only the findings this commit fixes. IDs restart in every run, so an ID without its run cannot be traced. If the run folder has an `IMPLEMENTATION-PLAN.md`, add a line between the two: `Audit-Batch: <batch> in <run>/IMPLEMENTATION-PLAN.md`.
