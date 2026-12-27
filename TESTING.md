# Testing

The tests check two prototypes in `VYWO/06_UI_Design`: `Desktop_App.html` (278 tests) and `Browser_Extension.html` (221 tests). Paths are resolved from the `tests` folder, so the commands also work from the project root.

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
| `npm test` | Everything, 499 tests, about 6 minutes. Each browser runs the same tests. |
| `npm run test:engine` | Queue engine, 14 tests. Needs no packages or browser. |
| `npm run test:regression` | Engine, B-01 to B-15, B-18, B-19 and B-23, 88 tests |
| `npm run test:extension` | Browser extension prototype, 221 tests, about 2 minutes |
| `node --test extension-model.test.js` | Extension rules, 35 tests. Needs no packages or browser. |
| `node --test e2e.test.js` | A single file |
| `npm run perf` | Idle cost and bulk-add time |

To run everything from the project root: `node --test --test-concurrency=1`

`--test-concurrency=1` runs the files one after another. It is recommended because time-sensitive tests can fail on a busy computer.

## Browser extension tests

| File | Scope |
| --- | --- |
| `extension-model.test.js` | 35 tests of the shared state without a browser: formats, duplicates, connection, waiting requests, preferences, timers |
| `extension.test.js` | 40 user flows in both themes: popup, video button, queue, connection, waiting requests, stable buttons, settings, keyboard, state shared between views |
| `extension-states.test.js` | 52 screens in both themes, including all 24 scenarios: axe rules, layout from 320 to 1280 px, covered buttons. Also 2 contrast tests. |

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
