# Testing

The tests check two prototypes in `VYWO/06_UI_Design`: `Desktop_App.html` (482 tests) and `Browser_Extension.html` (391 tests). Another 20 tests check the language files both share. Paths are resolved from the `tests` folder, so the commands also work from the project root.

## Requirements

- Node.js 22 or later (tested with 24.12.0)
- An installed copy of Google Chrome. Microsoft Edge is used if Chrome is missing.
- npm access for the first setup. No browser is downloaded.

## Setup

```
cd tests
npm ci
```

`package-lock.json` pins the versions: `playwright-core` 1.66.1 and `axe-core` 4.14.1. Once `tests/node_modules` exists, the tests run without network access.

## Running the tests

In the `tests` folder:

| Command | Scope |
| --- | --- |
| `npm test` | Everything, 893 tests, about 12 minutes. Each browser runs the same tests. |
| `npm run test:engine` | Queue engine, 14 tests. Needs no packages or browser. |
| `npm run test:regression` | Engine, B-01 to B-15, B-18, B-19 and B-23, 88 tests |
| `npm run test:extension` | Browser extension prototype without the two files below that test both prototypes, 371 tests |
| `npm run test:language` | Language files, language setting, focus, long messages, sample data and QA 1.8 findings, 138 tests |
| `node --test extension-model.test.js` | Extension rules, 35 tests. Needs no packages or browser. |
| `node --test e2e.test.js` | A single file |
| `npm run perf` | Idle cost and bulk-add time |
| `npm run perf:language` | Opening time, language switch time, event listeners, memory and idle cost of both prototypes, about 1 minute |

To run everything from the project root: `node --test --test-concurrency=1`

`--test-concurrency=1` runs the files one after another. Without a limit, time-sensitive tests can fail, because every file starts its own browser. The results below were made this way. In runs with two processes at the same time on a computer in use, single time-sensitive tests failed.

## Last full run

27 December 2026, Windows 11, `develop` with uncommitted changes

| Browser | Tests | Passed | Failed | Cancelled | Skipped |
| --- | --- | --- | --- | --- | --- |
| Chrome | 893 | 893 | 0 | 0 | 0 |
| Edge | 893 | 893 | 0 | 0 | 0 |

## Languages

English is the default language, but the test runners always set one, so no result depends on the default. The older suites check Turkish texts and run in Turkish. A test chooses another language with `lang: 'en'`, or `lang: null` for a first start without saved settings.

| File | Scope |
| --- | --- |
| `i18n.test.js` | 18 tests of the dictionaries and `i18n.js`, no browser |
| `language.test.js` | 35 tests of the desktop prototype: first start, storage, system language, kept state, focus |
| `extension-language.test.js` | 46 tests of the extension prototype: the same, B-25 and B-26 |
| `samples.test.js` | 11 tests of both prototypes: sample titles and folders in both languages, user input, media keys, duplicates and queue order after a language change |
| `qa18.test.js` | 28 tests of both prototypes: B-28 to B-32, notifications, side menu |

`layout.test.js`, `axe.test.js` and `extension-states.test.js` open every screen in both languages. In English they also search for Turkish leftovers. Every browser test fails if a translation is missing. Missing texts are recorded outside the page at the moment they are asked for, so a reload does not hide them, and a list that cannot be read counts as a failure.

## Browser extension tests

| File | Scope |
| --- | --- |
| `extension-model.test.js` | 35 tests of the shared state without a browser: formats, duplicates, connection, waiting requests, preferences, timers |
| `extension.test.js` | 40 user flows in both themes: popup, video button, queue, connection, waiting requests, stable buttons, settings, keyboard, state shared between views |
| `extension-states.test.js` | 52 screens in both themes and languages, including all 24 scenarios: axe rules, layout from 320 to 1280 px, covered buttons. Also 2 contrast tests. |

Every browser test also fails on a console error or on any request that does not go to a local file.

## Settings

| Environment variable | Purpose |
| --- | --- |
| `VYWO_BROWSER` | Full path of the browser to use |
| `VYWO_HTML` | Another copy of `Desktop_App.html` to test, such as one from an extracted release package |
| `VYWO_EXTENSION_HTML` | Another copy of `Browser_Extension.html` to test |

PowerShell example:

```
$env:VYWO_BROWSER = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
npm test
```

## Troubleshooting

Test names and messages are in Turkish.

- **"Test paketleri kurulu değil"** (test packages are not installed): run `npm ci` in the `tests` folder.
- **"Tarayıcı açılamadı"** (the browser could not be opened): Chrome or Edge is missing, or the environment does not allow browsers to start. Set the path with `VYWO_BROWSER`. A sandbox needs permission to start a browser.
- **Tests are reported as "cancelled"**: the browser stopped before the tests began. This is not a product failure. Run them again.
