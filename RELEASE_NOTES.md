# VYWO release notes

## VYWO v0.1.0-alpha.2 — Desktop and Browser Extension Preview

**Videos You Want, Offline.**

VYWO is a desktop media download manager with a companion browser extension, currently at the design stage. This preview adds the first browser extension prototype and makes the whole interface available in English and Turkish.

> **This is an interactive design prototype.** It runs on sample data. Downloads, conversions and exports are simulated, so no real media is downloaded and no files are created. The browser extension is a design preview and cannot be installed yet.

### What's new

- A browser extension prototype with 24 scenarios to explore
- English and Turkish in both prototypes, with English as the default
- More reliable clip times and Studio playback
- Notifications that no longer cover controls
- Fixes for both known issues of v0.1.0-alpha.1 (B-11 and B-12)

### Desktop prototype

- **Clip times:** incomplete times such as `1:` or `:30` are now rejected with a message, and fractions of a second are kept (B-11, B-13).
- **Studio:** a changed end point takes effect at once during playback, returning to cutting moves the playback position into the selected range, and leaving Studio pauses the preview (B-12, B-14, B-15). The playback counter no longer exceeds the total length (B-19).
- **Library and history:** search also finds text typed without accents.

### Browser extension prototype

- An extension window with media, downloads and settings screens, download profiles and bulk download
- A download button on a simulated video player that can be moved to any corner or turned off for a site
- A simulated desktop connection, including a lost connection, a closed app, a version mismatch and reconnection
- Requests made while disconnected wait in a list and are sent in order after reconnecting
- A duplicate check, so the same unfinished download is not added twice

### English and Turkish localization

Choose the language in the settings of each prototype, or let it follow the system. The change applies without a reload. Numbers, sizes, dates, plurals and the built-in sample media follow the language.

### UI and accessibility improvements

- Notifications have their own strip above or below the page and use the colours of the theme (B-18).
- The keyboard focus in the side menu is easier to tell apart from the current page.
- The extension prototype supports light, dark and system themes, keyboard navigation and a 150% preview scale.

### Testing and quality assurance

- **Source code:** all 901 automated tests passed in Google Chrome, and all 901 passed in Microsoft Edge. These runs used the prototype files in the repository, not the ZIP. v0.1.0-alpha.1 had 240 tests.
- **Release package:** the ZIP was extracted to a separate folder, and both prototypes went through targeted offline checks in Chrome and Edge. The checks covered the main screens, both languages, both themes and key download, Studio and extension flows. No missing files, script errors or external requests were found. The full test suite was not run on the ZIP.

See the [testing guide](TESTING.md) for details.

### Download and getting started

1. Download `VYWO-v0.1.0-alpha.2-preview.zip` from [Releases](https://github.com/mhmtcanaykn/vywo/releases). It is available there once this version is published.
2. Extract the whole archive. Do not open the pages from inside the ZIP.
3. Open one of these files in a current version of Chrome or Edge:
   - `06_UI_Design/Desktop_App.html`
   - `06_UI_Design/Browser_Extension.html`

No installation or internet connection is needed to run the prototypes. Keep the folders together, because the pages load their fonts, logos and texts from them. `README.txt` has instructions in English and Turkish.

### Known limitations

- Downloads, file conversion, exports and the connection between the extension and the desktop app are simulated.
- Queue and library contents reset when the page is reloaded.
- Disk-full, write-permission and FFmpeg errors are not simulated.
- Long option summaries on narrow cards can be read in full only with a mouse.
- The prototypes have not been tested with a real screen reader, or in Firefox and Safari.

### SHA-256 verification

```
2c4c690f944abb9edeb76a1c73085264db370a35c2f69bed517b549c8a1eadb4  VYWO-v0.1.0-alpha.2-preview.zip
```

Compare this value with the hash of your download.

Windows (PowerShell):

```powershell
Get-FileHash .\VYWO-v0.1.0-alpha.2-preview.zip -Algorithm SHA256
```

Linux or Git Bash:

```bash
sha256sum VYWO-v0.1.0-alpha.2-preview.zip
```

`SHA256SUMS.txt` contains the checksums, and `PACKAGE_MANIFEST.txt` lists every file in the ZIP with its size and SHA-256 value.

### License

The source code is available under the [MIT License](LICENSE). The VYWO name, logos, icons and brand artwork are not covered by it, see [BRAND_USAGE.md](BRAND_USAGE.md). The included Inter and JetBrains Mono fonts use the SIL Open Font License 1.1, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## VYWO v0.1.0-alpha.1 — Desktop Experience Preview

**Videos You Want, Offline.**

> **This is an interactive design prototype. It runs on sample data and does not download real media yet.**
> Links are never contacted, and nothing is saved to your download folder. To download media today, use the separate Python project, [Video Downloader](https://github.com/mhmtcanaykn/video-downloader).

This is the first public version of VYWO. It shows where the VYWO desktop experience is heading. Try the main flows, explore both themes and tell us what works and what does not. The design is a starting point and will change in later releases.

### What you can try

- **Add a link:** preview a sample video, choose a format and quality, and add it to the queue.
- **Manage the queue:** pause, resume, cancel, retry and undo, with simulated progress and speed.
- **Add in bulk:** paste several links at once or add a sample playlist.
- **Explore Studio:** cut a clip, convert a file or extract audio in a mock editor.
- **Check the edge cases:** open the **Senaryolar** (Scenarios) menu at the bottom right for error and empty states.
- **Switch themes:** dark and light themes cover every screen.

The interface is currently available in Turkish only.

### Getting started

1. Download `VYWO-v0.1.0-alpha.1-preview.zip`.
2. Extract the whole archive. Do not open the page from inside the ZIP.
3. Open `06_UI_Design/Desktop_App.html` in a current version of Chrome or Edge.

No installation or internet connection is needed. Keep the folders together, because the page loads its fonts, logos and styles from them.

### Quality

The prototype passed 240 of 240 automated tests in Chrome, covering queue behaviour, user flows, keyboard use, accessibility rules, contrast and layouts from 360 to 1920 px. A subset also passed in Microsoft Edge. Firefox and Safari have not been tested.

### Known issues

- **B-11:** Incomplete clip times are accepted. For example, `1:` is read as `01:00` and `:30` as `00:30`, in both the download preview and Studio.
- **B-12:** If you move the end handle earlier while Studio is playing, the preview plays past the new end. The export length is still correct.

### Known limitations

- Downloads, file operations, FFmpeg processing and the browser extension connection are simulated.
- Queue and library contents reset when the page is reloaded.
- Disk-full, write-permission and FFmpeg errors are not simulated.
- Long option summaries on narrow cards can be read in full only with a mouse.
- The prototype has not been tested with a real screen reader.

### What comes next

1. Browser extension design
2. Software architecture for the new desktop app
3. Integration with a Python download engine

The first stable release will be v1.0.0.

### License

The source code is available under the MIT License. The VYWO name, logos, icons and brand artwork are not covered by it, see `BRAND_USAGE.md`. The included fonts keep their own license, see `THIRD_PARTY_NOTICES.md`.

See `CHANGELOG.md` for the full list of changes.
