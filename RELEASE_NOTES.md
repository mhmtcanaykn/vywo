# VYWO v0.1.0-alpha.1 — Desktop Experience Preview

**Videos You Want, Offline.**

> **This is an interactive design prototype. It runs on sample data and does not download real media yet.**
> Links are never contacted, and nothing is saved to your download folder. To download media today, use the separate Python project, [Video Downloader](https://github.com/mhmtcanaykn/video-downloader).

This is the first public version of VYWO. It shows where the VYWO desktop experience is heading. Try the main flows, explore both themes and tell us what works and what does not. The design is a starting point and will change in later releases.

## What you can try

- **Add a link:** preview a sample video, choose a format and quality, and add it to the queue.
- **Manage the queue:** pause, resume, cancel, retry and undo, with simulated progress and speed.
- **Add in bulk:** paste several links at once or add a sample playlist.
- **Explore Studio:** cut a clip, convert a file or extract audio in a mock editor.
- **Check the edge cases:** open the **Senaryolar** (Scenarios) menu at the bottom right for error and empty states.
- **Switch themes:** dark and light themes cover every screen.

The interface is currently available in Turkish only.

## Getting started

1. Download `VYWO-v0.1.0-alpha.1-preview.zip`.
2. Extract the whole archive. Do not open the page from inside the ZIP.
3. Open `06_UI_Design/Desktop_App.html` in a current version of Chrome or Edge.

No installation or internet connection is needed. Keep the folders together, because the page loads its fonts, logos and styles from them.

## Quality

The prototype passed 240 of 240 automated tests in Chrome, covering queue behaviour, user flows, keyboard use, accessibility rules, contrast and layouts from 360 to 1920 px. A subset also passed in Microsoft Edge. Firefox and Safari have not been tested.

## Known issues

- **B-11:** Incomplete clip times are accepted. For example, `1:` is read as `01:00` and `:30` as `00:30`, in both the download preview and Studio.
- **B-12:** If you move the end handle earlier while Studio is playing, the preview plays past the new end. The export length is still correct.

## Known limitations

- Downloads, file operations, FFmpeg processing and the browser extension connection are simulated.
- Queue and library contents reset when the page is reloaded.
- Disk-full, write-permission and FFmpeg errors are not simulated.
- Long option summaries on narrow cards can be read in full only with a mouse.
- The prototype has not been tested with a real screen reader.

## What comes next

1. Browser extension design
2. Software architecture for the new desktop app
3. Integration with a Python download engine

The first stable release will be v1.0.0.

## License

The source code is available under the MIT License. The VYWO name, logos, icons and brand artwork are not covered by it, see `BRAND_USAGE.md`. The included fonts keep their own license, see `THIRD_PARTY_NOTICES.md`.

See `CHANGELOG.md` for the full list of changes.
