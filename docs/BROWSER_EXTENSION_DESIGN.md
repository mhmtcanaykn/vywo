# Browser extension design

This document covers the interactive design prototype in `VYWO/06_UI_Design/Browser_Extension.html` (stages 06.2 to 06.5). It is not a browser extension. It has no `manifest.json`, reads no real sites, downloads nothing and makes no network requests.

Open the file by double-clicking it in Chrome or Edge. Keep the `VYWO` folder complete, because the prototype loads files from its other folders.

## Design decisions

| Topic | Decision |
| --- | --- |
| Division of work | Everyday downloads happen in the extension. Queue order, parallel downloads, clips and folders stay in the desktop app. |
| Popup size | 380 px wide. The height follows the content up to 600 px, which is the browser's limit for popups. The content scrolls and the main buttons stay visible. |
| Visual language | Colours, fonts, buttons, switches and progress bars come from `Design_Tokens.css` and `Desktop_App/app.css`. The files are linked, not copied or changed. |
| Language | English by default, Turkish as a choice. See [INTERNATIONALIZATION.md](INTERNATIONALIZATION.md). |
| Messages | Messages are part of the layout. They never float over a button and never move the main buttons. A window below 600 px grows downwards and shows the message below the buttons. In a window without room, the message appears above the buttons and the scrolling content makes way for it. The text shows up to six lines. A longer one scrolls in its own area, which the keyboard can reach. The button of a message goes below a text that needs the whole width. |
| Double clicks | The second click of a double click belongs to the control of the first one. If another control has taken its place in between, the click is ignored. |
| Status | Every state has an icon and a word. Colour is only an extra cue. |
| Motion | Small transitions take 160 to 200 ms. `prefers-reduced-motion` turns them off. |

## Files

| File | Purpose |
| --- | --- |
| `data.js` | Sample pages, available formats and the 24 scenarios |
| `model.js` | Shared state: choices, waiting requests, connection, preferences. No DOM access. |
| `ui.js` | Shared templates and formatting |
| `popup.js` | Extension window |
| `overlay.js` | Button on the video, with a made-up page and player around it |
| `preview.js`, `preview.css` | Preview controls, simulated desktop and component library. Not part of the product. |
| `extension.css` | Styles of the popup and the video button |

`Desktop_App/engine.js` and `Desktop_App/samples.js` are shared with the desktop prototype. The texts come from `Locales`, and `model.js` only holds message keys.

## Preview

The preview controls use dashed lines and monospace text so they cannot be confused with the extension.

- **Views:** Extension Popup, Video Overlay, Desktop Connection, Component Library
- **Controls:** light, dark and system theme, language, both themes side by side, actual size or 150%, 380 or 320 px, scenario, reset
- **Links:** `#overlay/17` opens a view with a scenario.
- Scenarios 04 (scanning) and 10 (connecting) wait so they can be inspected. **Continue** continues them.
- Resetting the simulation keeps the extension settings. Those have their own reset in the settings screen.
- Another theme or language is applied to the open view. It keeps the focus and everything that is open.
- At 150% the extension window keeps the chosen width. If the page is narrower, the window scrolls sideways in its own area.

## Behaviour

### Format, quality and profiles

A profile is a named pair of format and quality. Changing either one switches to the custom profile. One function, `resolve`, turns the wish into something the media really has:

1. If the format is missing, use another format of the same kind, then any available format.
2. If the quality is missing, use the next lower one. If there is none, use the lowest.
3. Tell the user when the result differs from the wish.

Qualities that a media does not have are not listed. Missing formats are disabled. An unknown file size is shown as unknown in the summary, the total and the queue, without a percentage or remaining time.

### Duplicates

Repeated media on one page are merged before they are listed. For a new request:

| Same media in the queue | Result |
| --- | --- |
| Unfinished, same format and quality | Never added again, whatever the settings are |
| Failed, same format and quality | The existing item is retried |
| Finished, or queued in another format or quality | The user is asked, if the warning is on |

### Connection

| State | Popup | Requests | Downloads |
| --- | --- | --- | --- |
| Connected | Live queue | Sent at once | Running |
| Connecting | Last known queue | Wait | Not affected |
| No connection | Last known queue, controls disabled | Wait until connected or cancelled | Continue in the desktop app |
| App closed | Last known queue, button to open the app | Wait until connected or cancelled | Stop, and continue when the app opens |
| Version mismatch | Explanation and update button | Wait until connected or cancelled | Continue in the desktop app |

With automatic connection on, the extension connects when the desktop reports a change. It does not poll.

### Waiting requests

Every request passes through one list, `ext.outbox`, which the popup and the video button share.

- Each media is its own entry with its own `id`, also in a bulk download. The entry keeps the media, format, quality and profile as they were when it was requested. Later changes to the settings do not affect it.
- Entries are sent in the order they were made. An entry leaves the list only when the desktop has confirmed it, so a reconnection creates no duplicates.
- An entry the desktop did not take stays in the list as "Not sent". It is sent again on request or with the next connection.
- The same media, format and quality can wait only once. Another format or quality of a waiting media asks first, if the duplicate warning is on.
- The downloads tab lists all waiting requests with their number. They can be cancelled one by one or together. The video menu can cancel the requests of its own media.
- Only these cancel actions remove a request. Closing a message or menu, Escape, another tab, view or theme, the settings and a new scan do not.
- There is no fixed limit. The list cannot grow without end, because each combination of media, format and quality can wait only once.
- The list lives as long as the page. Reloading the page, choosing a scenario or resetting the simulation empties it, because each of these starts a new simulation.

In the desktop connection view, **Accepts requests** can be turned off to see requests that are not transferred.

A request to open a desktop screen is separate. Only the last one is kept, and it never replaces a download.

### Button on the video

- States: compact, expanded on hover or focus, menu, question, success and error
- It can be dragged and settles in the nearest corner. The menu offers the same four corners for keyboard use.
- It stays above the player controls in every corner. On players up to 560 px wide, the menu opens below the player.
- It is hidden in full screen, on sites the user turned off, and where there is no media.
- For protected content, the menu explains why and offers no download.

### Settings

Settings are stored in `localStorage` under `vywo-extension`. Values that are damaged or unknown fall back to the defaults. Defaults: English, system theme, button on, top right, MP4, best available quality, quick download on, duplicate warning on, automatic connection on. Resetting the settings keeps the language.

## Accessibility

The target is WCAG 2.2 AA. Every scenario is checked with axe in both themes, and token pairs and text over video are checked for contrast. The tabs use arrow keys, Escape closes the innermost layer, and focus returns to the control that opened it. Automated checks do not prove full conformance. A real screen reader has not been tested.

## Data model

A queue item holds `key`, `title`, `by`, `art`, `sec`, `fmt`, `q`, `size`, `got`, `speed`, `state` and `unknown`. States are `waiting`, `preparing`, `downloading`, `processing`, `paused`, `done` and `failed`.

`size` always has a value, because the simulated engine needs one to finish. If `unknown` is set, the interface does not show it before the download is done.

A waiting request holds `id`, `from`, `profile`, `state` (`waiting` or `failed`) and `job`, the queue item to create. The queue item keeps the `id` as `request`, which is how the transfer is confirmed.

## Work left for the real extension

| Simulated now | Needed later |
| --- | --- |
| `data.js` pages | Media detection in a content script, with permissions limited to what is needed |
| Engine in the same page | A bridge to the desktop app: Native Messaging or a local address, with authentication and a protocol version |
| `ext.request` and `ext.outbox` | A message with an identifier, so the desktop can confirm it and refuse duplicates. Storage that survives a browser restart. |
| `localStorage` | `chrome.storage` |
| Styles in the page | Shadow DOM for the video button, so site styles cannot change it |
| Linked desktop CSS | A small token and component file bundled with the extension |
| Snapshot on connection loss | State sent by the desktop when the extension reconnects |
| Sample protected media | Reliable detection of DRM. Protected content stays unsupported. |

Two simulation details reach into the engine: when the app is closed, processing items go back to waiting, and running items are paused and later resumed. The real desktop app must define this itself.
