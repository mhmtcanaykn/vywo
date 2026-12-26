# Changelog

All notable changes to VYWO are documented here.

## [v0.1.0-alpha.1] - Unreleased

**Not published yet.** This entry is prepared for the upcoming pre-release.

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
