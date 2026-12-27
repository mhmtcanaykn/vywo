<p align="center">
  <img src="VYWO/05_GitHub/VYWO_Slogan.webp" alt="VYWO: Videos You Want, Offline.">
</p>

<p align="center">
  <a href="RELEASE_NOTES.md"><img src="VYWO/05_GitHub/Version.svg" alt="Version: v0.1.0-alpha.1"></a>
  <a href="ROADMAP.md"><img src="VYWO/05_GitHub/Status.svg" alt="Status: Prototype"></a>
  <a href="TESTING.md"><img src="VYWO/05_GitHub/Tests.svg" alt="Tests: 893 passed"></a>
  <a href="LICENSE"><img src="VYWO/05_GitHub/License.svg" alt="License: MIT"></a>
</p>

# VYWO

VYWO is a desktop media download manager in development. The goal is one app for adding links, managing a download queue and making simple media edits.

> **Current status: design preview.** v0.1.0-alpha.1 is an interactive prototype that runs on sample data. It does not download real media yet.

| Dark | Light |
| --- | --- |
| ![Home screen in the dark theme](docs/images/home-dark.png) | ![Home screen in the light theme](docs/images/home-light.png) |

## Try the prototype

1. Download the preview ZIP from [Releases](https://github.com/mhmtcanaykn/vywo/releases) and extract it, or clone this repository.
2. Open `Desktop_App.html` in a current version of Chrome or Edge. It is in `06_UI_Design` in the ZIP and in `VYWO/06_UI_Design` in the repository.

No installation or internet connection is needed. Keep the folders together, because the page loads its fonts, logos and styles from them. On `develop` the interface opens in English, and Turkish can be chosen under **Settings > Appearance**. The published v0.1.0-alpha.1 is in Turkish only, and so are the screenshots above.

## What the prototype shows

- Link preview with format, quality, clip range and subtitle options
- A simulated queue with pause, resume, cancel, retry, undo and a speed limit
- Bulk add and playlists
- Library, History, Extensions and Settings screens
- A Studio mock-up for cutting, converting and extracting audio
- Dark and light themes, keyboard navigation and layouts from 360 to 1920 px
- English and Turkish, with a system default option (on `develop`, not released yet)
- A **Scenarios** (Senaryolar) menu that opens error and empty states

## Known issues

These issues are in the published v0.1.0-alpha.1. Fixes are on the `develop` branch and have been independently verified. They are not released yet.

- **B-11: Incomplete clip times are accepted.** `1:` is read as `01:00` and `:30` as `00:30`, in both the download preview and Studio. Enter times as `mm:ss`.
- **B-12: Studio playback can pass a changed end point.** If you move the end handle earlier during playback, the preview continues past it. Pause and play again to apply the new end. The export length is correct.

Other limitations are listed in the [release notes](RELEASE_NOTES.md).

## Tests

The current development suite has 893 tests: 482 for the desktop prototype, 391 for the browser extension prototype and 20 for the shared language files. All of them pass in Chrome and Edge. v0.1.0-alpha.1 was published with 240. You need Node.js 22 or later and an installed Chrome or Edge.

```
cd tests
npm ci
npm test
```

See [TESTING.md](TESTING.md) for details.

## Project structure

```
VYWO/                  Design package and prototype
  01_Brand_Guidelines/ Brand guide, colours and design tokens
  02_Logos/            Logos
  03_App_Icons/        App icons
  04_Browser_Extension/ Extension icons
  05_GitHub/           Banner, social preview and animation
  06_UI_Design/        Interactive prototypes and static mock-ups
  07_Website/          Favicon and Open Graph image
docs/images/           Screenshots
tests/                 Automated tests
```

`06_UI_Design/Download_Flow.html` is an earlier, simpler concept kept for reference.

## Documentation

- [Roadmap](ROADMAP.md)
- [Changelog](CHANGELOG.md)
- [Release notes](RELEASE_NOTES.md)
- [Testing guide](TESTING.md)
- [Browser extension design](docs/BROWSER_EXTENSION_DESIGN.md)
- [Internationalization](docs/INTERNATIONALIZATION.md)

## License

Source code, tests and technical documentation are available under the [MIT License](LICENSE).

**The VYWO name, logos, icons and original brand artwork are not covered by the MIT License.** See [BRAND_USAGE.md](BRAND_USAGE.md) for what you may do with them. The included fonts use the SIL Open Font License, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
