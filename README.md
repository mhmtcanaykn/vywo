<p align="center">
  <img src="VYWO/05_GitHub/VYWO_Slogan.webp" alt="VYWO: Videos You Want, Offline.">
</p>

<p align="center">
  <a href="RELEASE_NOTES.md"><img src="VYWO/05_GitHub/Version.svg" alt="Version: v0.1.0-alpha.2"></a>
  <a href="ROADMAP.md"><img src="VYWO/05_GitHub/Status.svg" alt="Status: Prototype"></a>
  <a href="TESTING.md"><img src="VYWO/05_GitHub/Tests.svg" alt="Tests: 901 passed"></a>
  <a href="LICENSE"><img src="VYWO/05_GitHub/License.svg" alt="License: MIT"></a>
</p>

# VYWO

VYWO is a desktop media download manager with a companion browser extension. The goal is one place to add links, manage a download queue, find downloaded files and make simple edits.

The project is at the design stage. This repository contains interactive prototypes of the desktop app and the extension, the brand package and the automated tests.

## Current development status

> **VYWO is an interactive design prototype.** It runs on sample data. It does not download media, export files or contact the links you enter.

| Version | Status | Contents |
| --- | --- | --- |
| [v0.1.0-alpha.1](https://github.com/mhmtcanaykn/vywo/releases/tag/v0.1.0-alpha.1) | Published pre-release | Desktop prototype, in Turkish only |
| v0.1.0-alpha.2 | Interactive preview · [Release status and downloads](https://github.com/mhmtcanaykn/vywo/releases) | Desktop and browser extension prototypes, in English and Turkish |

The images and recordings on this page show v0.1.0-alpha.2. All titles, sizes, speeds and progress values are sample data. Some simulated steps are sped up in the recordings.

<details>
<summary>Known issues in v0.1.0-alpha.1</summary>
<br>

Both are fixed in v0.1.0-alpha.2.

- **B-11: Incomplete clip times are accepted.** `1:` is read as `01:00` and `:30` as `00:30`, in both the download preview and Studio. Enter times as `mm:ss`.
- **B-12: Studio playback can pass a changed end point.** If you move the end handle earlier during playback, the preview continues past it. Pause and play again to apply the new end. The export length is correct.

Other limitations are listed in the [release notes](RELEASE_NOTES.md#vywo-v010-alpha1--desktop-experience-preview).

</details>

## Hero demo

Paste a link, check the preview, choose a quality and follow the simulated download.

<p align="center">
  <img src="docs/images/alpha-2/01-hero-demo.webp" alt="Recording of the VYWO home screen: a link is pasted, the preview opens, 1440p is chosen and a simulated download starts." width="100%">
</p>

## Key features

All features below are part of the prototype and work with simulated data.

- **Link preview:** thumbnail, title, formats, qualities and estimated sizes before anything is added
- **Download options:** clip range, subtitles, bulk add and playlists
- **Queue control:** pause, resume, cancel, retry, undo and a speed limit
- **Library and history:** search, filters and a record of past activity
- **Studio:** trim a clip, convert the format or extract the audio
- **Browser extension:** media detection, download profiles and a queue shared with the desktop app
- **Accessibility:** keyboard navigation and automated accessibility checks in both themes

## Download Manager

Each download shows its progress, speed and remaining time. Paused and failed downloads can be continued from where they stopped.

<p align="center">
  <img src="docs/images/alpha-2/04-download-manager.png" alt="Downloads screen in the dark theme with two active downloads and one failed download that can be retried." width="100%">
</p>

<details>
<summary>Recording: pause, resume and complete a download</summary>
<br>

<p align="center">
  <img src="docs/images/alpha-2/02-download-manager.webp" alt="Recording of the Downloads screen: a download is paused, resumed and moves to the completed list." width="100%">
</p>

The simulated transfer is sped up after it is resumed.

</details>

## Media Library

Completed downloads are collected in one library. Files can be searched, filtered by video or audio, and opened in Studio.

<p align="center">
  <img src="docs/images/alpha-2/05-media-library.png" alt="Library screen in the light theme with six media files, a search field and filters for video and audio." width="100%">
</p>

<details>
<summary>Recording: filter, search and open a file</summary>
<br>

<p align="center">
  <img src="docs/images/alpha-2/03-media-library.webp" alt="Recording of the Library: the audio and video filters are used, a search finds one video, and it opens in Studio." width="100%">
</p>

The selected sample video opens in Studio.

</details>

## Studio

Set the start and end of a clip with the handles, check it in the preview and export it. The original file stays unchanged by design.

<p align="center">
  <img src="docs/images/alpha-2/04-studio.webp" alt="Recording of Studio: the start and end handles of a clip are moved, the clip is previewed and a simulated export finishes with a notification." width="100%">
</p>

Playback and export are simulated and sped up in this recording. No file is created.

## Browser Extension

The extension finds the media on a page, offers profiles and qualities, and hands the download to the desktop queue.

<p align="center">
  <img src="docs/images/alpha-2/05-browser-extension.webp" alt="Recording of the extension window next to the simulated desktop queue: the page is scanned, 1440p is chosen and Quick Download adds the video to the queue." width="100%">
</p>

The extension is a web page prototype. It cannot be installed in a browser yet, and its connection to the desktop app is simulated. See the [browser extension design](docs/BROWSER_EXTENSION_DESIGN.md).

## Video Overlay

A small button on the video player opens a short download menu. It can be moved to any corner or hidden for a site.

<p align="center">
  <img src="docs/images/alpha-2/09-video-overlay.png" alt="Video player with the open VYWO menu: format and quality fields, Quick Download, Audio Only and Open in App." width="100%">
</p>

<details>
<summary>Recording: download from the player</summary>
<br>

<p align="center">
  <img src="docs/images/alpha-2/06-video-overlay.webp" alt="Recording of a video player: the VYWO button opens a menu, 1080p is chosen and the video is added to the queue." width="100%">
</p>

The video page and the queue are simulated.

</details>

## Themes and Languages

Dark and light themes cover every screen and can follow the system setting. The interface is available in English and Turkish. Both settings apply at once, without a reload.

<p align="center">
  <img src="docs/images/alpha-2/12-themes.png" alt="Home screen split in the middle, with the dark theme on the left and the light theme on the right." width="100%">
</p>

<details>
<summary>Recording: switch the theme</summary>
<br>

<p align="center">
  <img src="docs/images/alpha-2/07-theme-switching.webp" alt="Recording of the home screen changing from the dark to the light theme and back." width="100%">
</p>

The screen keeps its content when the theme changes.

</details>

<details>
<summary>Recording: switch the language</summary>
<br>

<p align="center">
  <img src="docs/images/alpha-2/08-language-switching.webp" alt="Recording of the settings screen changing from English to Turkish and back." width="100%">
</p>

Numbers, sizes, dates and plurals follow the language. See [Internationalization](docs/INTERNATIONALIZATION.md).

</details>

## Try the prototype

No installation or internet connection is needed to run the prototypes. Use a current version of Chrome or Edge.

**v0.1.0-alpha.2 (English and Turkish)**

Check [GitHub Releases](https://github.com/mhmtcanaykn/vywo/releases) for package availability.

1. Download `VYWO-v0.1.0-alpha.2-preview.zip`.
2. Extract the whole archive. Do not open the pages from inside the ZIP.
3. Open `06_UI_Design/Desktop_App.html` or `06_UI_Design/Browser_Extension.html`.

**Development branch (latest changes)**

```
git clone --branch develop https://github.com/mhmtcanaykn/vywo.git
```

Open one of these files in the browser:

- `VYWO/06_UI_Design/Desktop_App.html`
- `VYWO/06_UI_Design/Browser_Extension.html`

**v0.1.0-alpha.1 (Turkish only)**

1. Download `VYWO-v0.1.0-alpha.1-preview.zip` from the [v0.1.0-alpha.1 release](https://github.com/mhmtcanaykn/vywo/releases/tag/v0.1.0-alpha.1).
2. Extract the whole archive.
3. Open `06_UI_Design/Desktop_App.html`.

Keep the folders together, because the pages load their fonts, logos and styles from them. The **Scenarios** menu (**Senaryolar** in Turkish) of the desktop prototype opens error and empty states.

## Testing

The last verified full run passed all 901 tests in both browsers: Chrome 901/901 and Edge 901/901. Of these, 483 are for the desktop prototype, 398 for the extension prototype and 20 for the shared language files. v0.1.0-alpha.1 was published with 240 tests.

You need Node.js 22 or later and an installed copy of Chrome or Edge.

```
cd tests
npm ci
npm test
```

See the [testing guide](TESTING.md) for single test groups and settings.

## Roadmap

| Stage | Status |
| --- | --- |
| 01–05: Brand, logos, animation and desktop interface | Done |
| 06: Browser extension design | In progress |
| 07: Software architecture | Planned |
| 08: Python engine integration | Planned |
| 09: GitHub project setup | Planned |

Real downloads are planned for stage 08. The first stable release that downloads real media will be v1.0.0. See the [roadmap](ROADMAP.md) for details.

## Documentation

- [Changelog](CHANGELOG.md)
- [Release notes](RELEASE_NOTES.md) for v0.1.0-alpha.2 and v0.1.0-alpha.1
- [Testing guide](TESTING.md)
- [Browser extension design](docs/BROWSER_EXTENSION_DESIGN.md)
- [Internationalization](docs/INTERNATIONALIZATION.md)

<details>
<summary>Project structure</summary>
<br>

```
VYWO/                   Design package and prototypes
  01_Brand_Guidelines/  Brand guide, colours and design tokens
  02_Logos/             Logos
  03_App_Icons/         App icons
  04_Browser_Extension/ Extension icons
  05_GitHub/            Banner, badges, social preview and animation
  06_UI_Design/         Interactive prototypes and static mock-ups
  07_Website/           Favicon and Open Graph image
docs/                   Design documents and images
tests/                  Automated tests
```

`06_UI_Design/Download_Flow.html` is an earlier, simpler concept kept for reference.

</details>

## License and branding

Source code, tests and technical documentation are available under the [MIT License](LICENSE).

**The VYWO name, logos, icons and original brand artwork are not covered by the MIT License.** See [BRAND_USAGE.md](BRAND_USAGE.md) for what you may do with them. The included fonts use the SIL Open Font License, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
