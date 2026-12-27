# Changelog

All notable changes to VYWO are documented here.

## [Unreleased]

Changes on the `develop` branch after v0.1.0-alpha.1. They are not part of a published version yet.

### Fixed

- Incomplete clip times such as `1:` and `:30` are rejected with a message instead of being read as `01:00` and `00:30`. Signs, exponents and other text that is not a plain time are rejected too. The download preview and Studio now share one validation rule (B-11).
- Changing the end point during Studio playback takes effect at once. Playback stops at the new end if it has already passed it, and otherwise continues up to it. Switching between cutting and converting also updates the limit (B-12).
- Studio checks the start and end times together. Correcting them one after the other no longer drops the first value, and text that is not valid yet stays in the field until it is corrected (B-11).
- Fractional clip times are kept. A range of `1.5` to `2` stays 0.5 seconds in the preview, Studio, the queue card and the export, and is shown as `00:01.5` instead of being rounded or widened to a second (B-13).
- Returning to cutting in Studio moves the playback position into the selected range (B-14).
- Leaving Studio pauses its preview and keeps the position. Restarting playback updates the position marker at once (B-15).
- Notifications in the desktop prototype no longer cover controls. They get a strip of their own above or below the page, and the page does not move under the pointer (B-18).
- The Studio playback counter does not exceed the total of a source with a fractional length (B-19).

The following issues were found and fixed in the browser extension prototype before its first release:

- All requests made without a desktop connection are kept and sent in order after reconnecting. Before, a newer request replaced the waiting one (B-20).
- Closing a message or menu, pressing Escape, changing tabs or settings and scanning again no longer cancel a waiting request (B-21).
- Messages no longer move the main buttons of the extension window, and a double click cannot trigger a control that has just appeared under the pointer (B-22).

### Added

- **Browser extension prototype** in `VYWO/06_UI_Design/Browser_Extension.html`. It runs on sample data. It is not an installable extension and does not download anything.
  - Extension window with media, downloads and settings screens, download profiles, formats and qualities that depend on the media, and bulk download for pages with several media.
  - Download button on a simulated video player. It can be moved to any corner, turned off per site, and is hidden in full screen.
  - Simulated desktop connection with lost connection, closed app, version mismatch and reconnection. The extension window, the video button and the simulated desktop share one state.
  - List of requests that wait for the desktop, with their number, single and full cancellation, and requests that could not be transferred.
  - Duplicate check. The same unfinished download is never added twice.
  - Preview with 24 scenarios, light, dark and system themes, a side-by-side comparison and a component library.
- Design document for the extension in `docs/BROWSER_EXTENSION_DESIGN.md`.
- 221 tests for the extension prototype.
- 38 regression tests for B-11 to B-15, B-18, B-19 and B-23 in both themes. The desktop suite now has 278 tests.

### Changed

- Layout tests wait for the browser to draw a frame after a new window size instead of a fixed time (B-23). A B-12 test no longer depends on how quickly two clicks follow each other.

## [v0.1.0-alpha.1] - 2026-12-26

Interactive design prototype of the new VYWO desktop interface. It runs on sample data and does not download anything. VYWO is a new, independent project with its own version numbers.

### Added

- **Desktop interface prototype** with Home, Downloads, Library, Studio, History, Extensions and Settings screens, a collapsible sidebar and a status bar. The interface is in Turkish.
- **Link preview** with title, duration, format, quality, estimated size and target folder, plus saved profiles, clip range, subtitles, edit-compatible output and sponsor removal options.
- **Simulated download queue** with progress, speed, remaining time, pause, resume, cancel, retry, undo, parallel downloads and a total speed limit.
- **Bulk add** for several links at once, and playlist handling.
- **Studio** mock-up for cutting, converting and extracting audio.
- **Scenarios menu** that opens empty, error, sign-in and interrupted-download states.
- **Dark and light themes**, keyboard navigation, and layouts checked from 360 to 1920 px.
- **Automated test suite** with 240 tests covering the queue engine, regressions, user flows, keyboard use, accessibility rules, contrast and layout.

### Fixed

Issues found and fixed while the prototype was under review:

- Bulk add applies the same link rules as single entry (B-01).
- Changing the format while editing a profile keeps the selected quality (B-02).
- The queue no longer stays silently on hold after "Pause all", including when the last clip finishes or fails (B-03, B-07).
- The total speed limit is shared only between running downloads and is not exceeded (B-04).
- Clip range errors no longer carry over to the next preview or Studio file (B-05).
- Subtitle, edit-compatible and sponsor choices reach the queued item and appear on its card (B-06).
- Retrying an item while the queue is on hold keeps it waiting and explains why (B-08).
- Switching from a playlist to a single video updates the title, duration and details (B-09).
- Every Studio export starts from zero instead of inheriting progress and options (B-10).
- History shows "–" instead of "0.0 MB" when a file size is unknown.

### Performance

- The simulated engine stops its clock when nothing is running.
- Bulk add redraws the interface once instead of once per link.

### Known issues

- **B-11:** Incomplete clip times are accepted. For example, `1:` is read as `01:00` and `:30` as `00:30`, in both the download preview and Studio.
- **B-12:** If the end handle is moved earlier during Studio playback, the preview plays past the new end. The export length is correct.

### Known limitations

- No real downloads, file access, FFmpeg processing or browser extension connection.
- Queue and library contents are samples and reset when the page is reloaded.
- Disk-full, write-permission and FFmpeg errors are not simulated.
- On narrow cards, a long option summary is cut off and its full text appears only on mouse hover.
- The prototype has not been tested with a real screen reader.
