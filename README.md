# Love Logs

A private, local-first journal for intimate moments. It is a mobile-first web app (installable as a PWA) in the **Iris Keepsake** design system: a pearl ground, white 20pt cards, one periwinkle-to-mauve wash card, and a single iris-violet circle per screen.

Everything stays on your device. There is no account, no server and no analytics: the app is a static bundle that keeps its data in the browser's `localStorage`.

![Love Logs screens](docs/screenshots/overview.png)

## What it does

- **Log a moment in a few taps.** Time, duration, a 1–5 heart rating, mood (Tender, Playful, Passionate, Relaxed, Adventurous, Cozy), protection, place, partner and a private note. Recent places and partners are one tap away.
- **Timeline.** Entries grouped by month, newest first, with a mood filter and search over places, people, moods and notes.
- **Insights.** This week at a glance, a month calendar you can page back through, when it happens (by hour and by weekday), average time and pace, most and least common mood, protection use, and one plain-language observation.
- **App lock.** A 4-digit passcode (on-screen keys or keyboard), locking on demand, on a delay, or as soon as the app is hidden. "Hide Notes in Lists" keeps notes off the home and timeline screens.
- **Your data is yours.** Export a JSON backup or a CSV, import a backup (merged by entry id, never duplicated), or erase everything.
- **Light, dark or system theme**, and **English or Simplified Chinese**, chosen in Settings or followed from the browser (see [Languages](#languages)).
- **Works offline** once opened, and installs to the home screen.

## Getting started

Node 20 or newer.

```sh
npm install
npm run dev        # http://localhost:5173, also reachable from a phone on the same network
npm run build      # type-checks, then writes dist/
npm run preview    # serves dist/
```

The build uses relative URLs and a hash router (`#/timeline`), so `dist/` can be hosted at the root of a domain, under a sub-path, or from any static file server without extra configuration.

| Script | What it does |
| --- | --- |
| `npm run check` | Type-check, lint, the token guard and the whole test suite. Run this before pushing. |
| `npm test` / `npm run test:watch` | Vitest (jsdom + Testing Library). |
| `npm run check:tokens` | Fails if a colour, radius, shadow, font or motion value lives anywhere but the token file (see below). |
| `npm run screenshots` | Photographs the built app in Chrome into `docs/screenshots`, in English and in Chinese (run `npm run build` first). Add `-- --all --out <dir>` for the dark, small-phone and tablet checks (kept out of `docs/`). Set `CHROME_PATH` if Chrome is not at a common location. |
| `npm run icons` | Redraws the PNG app icons from `public/icon.svg` (uses Chrome, like the screenshots). |

## The design system

[`DESIGN.md`](DESIGN.md) is the Iris Keepsake specification, kept exactly as published. It is the brief; do not edit it.

[`src/design/tokens.css`](src/design/tokens.css) is the single token file, written first and derived from `DESIGN.md`: the palette (light and a derived dark theme), the 38pt control circle, card radius and shadow, type scale (with Chinese overrides), spacing, motion and z-layers. Components read these as `var(--…)` and contain no colour, radius, shadow, font or timing literal of their own. Two checks keep it that way:

- `npm run check:tokens` scans every stylesheet, script and `index.html` for literals where a token exists, for `var()` names that are defined nowhere, for overrides of tokens that do not exist, and for a manifest or `theme-color` that drifted from the page ground.
- `src/design/tokens.test.ts` keeps the tokens in step with the numbers in `DESIGN.md` (sizes, radii, shadow, type, colours).

The rules the screens follow, in short: at most **one iris element** per screen (the 56pt "new entry" circle, or the 38pt top-bar circle on detail and edit screens); one wash card with a 58pt white figure; charts are capsule bars with no gridlines; the tab bar is a floating white capsule; sheets have 34pt top corners; destructive actions use rose, never iris; iris is never a text or link colour.

## Privacy and data

- Entries and settings live in `localStorage` under `love-logs:v1`. Clearing site data, or switching browser or profile, starts you from an empty journal, so **export a backup now and then**.
- The passcode is stored as a salted SHA-256 hash, never in clear. It is a **screen lock, not encryption**: someone with access to the browser's storage can still read the entries. The Settings screen says so.
- Backups contain entries only. The passcode and preferences are never exported, and importing a backup never changes your lock.
- CSV cells that begin with `=`, `+`, `-`, `@`, a tab or a carriage return are prefixed with an apostrophe so a spreadsheet cannot run them as formulas, and the file carries a byte order mark so Excel reads the UTF-8 correctly.
- If the browser refuses a write (private mode, a full disk) the app says so once and keeps working from memory.

## Languages

The interface is written in **English** and **Simplified Chinese (简体中文)**. *Settings → Appearance → Language* offers *Automatic*, *简体中文* and *English*. Automatic follows the browser's language list, and follows it again if the browser's language changes while the app is open. Any Chinese (Traditional included) shows Simplified; every other language shows English.

![Love Logs in Simplified Chinese](docs/screenshots/overview-zh.png)

The language is more than the words on the screen:

- **The page itself.** The document language (which switches the Chinese typography), the tab title, the page description, the name under the home-screen icon and the linked web manifest all follow the interface language from the app's first render (the static `index.html` is English).
- **Dates, times and numbers** come from `Intl`, so Chinese gets `12月7日星期一`, a 24-hour clock and a Monday-first calendar, and English gets `Monday, December 7`, AM/PM and a Sunday-first calendar. Plurals use paired `.one` / `.other` messages.
- **The date field of the entry form.** A browser draws its own date and time control in the *browser's* language, so a Chinese interface in an English browser would show `12/08/2026, 12:05 AM`. The control sits invisibly over the same moment written in the app's language, and still opens the browser's picker.
- **The CSV export** is written in the interface language (header, moods, protection). The JSON backup keeps stable identifiers, so a backup made in one language restores in the other.

### Adding a language

1. Add its tag to `LOCALES` in `src/domain/types.ts`. The compiler and the tests then list everything below that is missing.
2. Write the dictionary, e.g. `src/i18n/fr.ts`, as a `Record<MessageKey, string>` (copy `en.ts`, the source of the keys). Tests check that every key exists, that placeholders match English, that plurals are paired, and that every message is used. Name the language in its own words under `settings.language.<tag>` in *every* dictionary.
3. Add its row to `LOCALE_CONFIG` in `src/i18n/translator.ts`: the dictionary, the first day of the week, how weekdays and months read, and which browser language tags should show it. The language picker in Settings builds itself from the list.
4. Copy `public/manifest.webmanifest` to `public/manifest.<tag>.webmanifest` and change only `lang`, `name`, `short_name` and `description` (a test keeps them in step with the dictionary). The service worker caches everything in `public/`.
5. Run `npm run check`, then `npm run build && npm run screenshots` to see it.

Only the `one` and `other` plural forms exist; a language that needs more (Russian, Arabic) must extend `tn()` first.

## How it is built

React 19, TypeScript, Vite, CSS Modules over the token file, Phosphor icons. No UI kit and no state library.

```
src/
  design/    tokens.css, base.css, names.ts (hue and swatch names -> tokens)
  domain/    pure logic: types, dates, stats, backup, CSV, PIN, sanitising, SHA-256
  state/     the store (external store + localStorage persistence)
  i18n/      typed message keys (en is the source), zh-CN, translator (one config row per language), browser-language hook
  app/       App shell, lock, theme, clock, file helpers
  screens/   Home, Timeline, Insights, EntryDetail, EntryEditor, Settings, lock and PIN flows
  ui/        Iris Keepsake components: cards, wash card, charts, lists, sheet, PIN pad, tab bar
  test/      setup, factories and download capture shared by the tests
scripts/     check-tokens, screenshots (+ seed data), icons, service-worker template
```

A few choices worth knowing:

- **Pure domain layer.** Statistics take an explicit `now`, so every number on the Insights screen is testable at a fixed moment.
- **Injected storage.** `createStore(storage)` takes anything shaped like `Storage`; tests use an in-memory one, and unreadable saved data is set aside rather than overwritten.
- **Typed messages.** `en.ts` defines the keys; `zh-CN.ts` must provide every one (checked by the compiler and a test), plurals use paired `.one` / `.other` keys.
- **Modal layers are portalled and make the app inert**, with a focus trap and Escape to close; the toast region is a polite live region.
- **Service worker** is generated at build time from `scripts/sw.template.js`, with a cache name derived from the file list, so a new build always replaces the old cache.

## Tests

`npm test` runs about 370 tests: the domain and store, i18n (including a scan of every screen, in each language, for words left in the other one), the router, token parity with `DESIGN.md`, the charts, and integration tests that drive the whole app the way a person would (log, edit and delete an entry; search and filter; set, change and remove the lock; switch theme and language; export, import and erase).

## Known limits

- The capsule charts are drawn with CSS and labelled as images; their headline ("Mostly around 11 PM") is real text beside them, but individual bar values are not announced.
- The journal is per browser and per device. There is deliberately no sync.
- The browser's own date and time picker, the popup that opens from the entry form, is drawn in the browser's language; only the text beside it follows the app's.

## Screenshots

`docs/screenshots` holds the images the README uses, taken from the built app at 393 × 852 with a pinned clock and demo data (`scripts/seed.mjs`, which also has a Chinese edition for `overview-zh.png`). Regenerate them with `npm run build && npm run screenshots`.
