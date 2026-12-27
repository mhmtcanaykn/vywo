# VYWO roadmap

**Videos You Want, Offline.** Last updated 27 December 2026.

VYWO brings link-based media downloads, a download queue and basic media editing together in one desktop app.

**Next goal:** independent verification of the browser extension prototype and the QA 1.6 fixes in stage 06.6. The design of stages 06.3 to 06.5 was approved by the project owner on 27 December 2026. Stage 06.1 was completed on 27 December 2026. v0.1.0-alpha.1 was published on 26 December 2026. Stage 05 was approved on 26 December 2026. The current design is a starting point and may change in later releases. The prototype runs on sample data. A real download engine will be connected in stage 08.

## Stages

| No. | Stage | Status |
| --- | --- | --- |
| 01 | Brand identity | Done |
| 02 | Logos and icons | Done |
| 03 | GIF animation | Done |
| 04 | Download flow prototype | Done |
| 05 | Detailed desktop interface and user experience | Done |
| 06 | Browser extension design | 06.1 to 06.5 done, 06.6 waiting for independent verification |
| 07 | Software architecture | Planned |
| 08 | Python engine integration | Planned |
| 09 | GitHub project setup | Planned |

## Release milestones

### v0.1.0-alpha.1: Desktop Experience Preview (published 26 December 2026)

First public version. Interactive prototype from stage 05 with sample data and no real downloads.

- [x] Independent review and approval of stage 05
- [x] Public documentation, licensing and `.gitignore`
- [x] `VYWO-v0.1.0-alpha.1-preview.zip`, checked in a separate folder
- [x] Create the public `vywo` repository
- [x] Publish as a GitHub pre-release

### v1.0.0: First stable release

Target for the first version that downloads real media. Requires stages 06 to 09.

## 01–04: Completed design work

- [x] Choose the VYWO name, slogan and purple accent. Document colours and typography in the brand guide.
- [x] Create the V/W monogram, horizontal and slogan logos, and Windows and browser icons.
- [x] Create the GIF in which the VYWO letters expand into the slogan while the monogram stays still.
- [x] Build an interactive prototype of link entry, quality selection and the queue in two themes.

The animation is `VYWO/05_GitHub/VYWO_Slogan.gif` and the prototype is `VYWO/06_UI_Design/Download_Flow.html`.

## 05: Desktop interface

The hybrid layout keeps quick downloads on the home screen. Detailed queue controls and media tools are in the side menu.

- [x] Design the title bar, collapsible side menu and status bar.
- [x] Place the link field, last used profile and active download summary on the home screen.
- [x] Show the thumbnail, title, duration, format, quality, estimated size and target folder in the media preview.
- [x] Show progress, speed, remaining time and available actions on download cards.
- [x] Design the empty queue, link analysis, invalid link, failed download and retry states.
- [x] Complete the Library, Studio, History, Extensions and Settings screens.
- [x] Check keyboard focus, contrast and narrow window layouts in both themes.

**Acceptance criterion (met):** in both themes, a user can add a link, choose a quality, follow the item in the queue and retry after a sample error.

The prototype is `VYWO/06_UI_Design/Desktop_App.html`.

## 06: Browser extension

### 06.1: Preparation (completed 27 December 2026)

Fixes for B-11 to B-17 passed independent verification in QA 1.5 with a GO decision. They are on `develop` and are not published yet. The decision covers stage 06.1 and the move to 06.2. It does not approve an alpha.2 release.

- [x] Fix B-11 to B-17
- [x] Independent review and approval of the fixes
- [x] Full test suite: Chrome 270/270, Edge 270/270, with no failed, cancelled or skipped tests

### 06.2: Design decisions (completed 27 December 2026)

- [x] Hybrid approach approved: everyday downloads in the extension, advanced work in the desktop app
- [x] Popup size, visual language, themes, motion and accessibility targets recorded in [docs/BROWSER_EXTENSION_DESIGN.md](docs/BROWSER_EXTENSION_DESIGN.md)

### 06.3: Extension window and video button (design approved 27 December 2026)

- [x] Media, downloads and settings screens, including several media on one page
- [x] Download button on the video player

### 06.4: Interactive prototype (design approved 27 December 2026)

- [x] `VYWO/06_UI_Design/Browser_Extension.html` with four views, theme comparison and 24 scenarios

### 06.5: Desktop connection simulation (design approved 27 December 2026)

- [x] Shared state between the popup, the video button and the simulated desktop
- [x] Connection loss, closed app, version mismatch, reconnection and duplicate checks

### 06.6: Independent QA (waiting for verification)

QA 1.6 reviewed stages 06.3 to 06.5 and gave a NO-GO decision for v0.1.0-alpha.2. The fixes are on `develop`. Alpha.2 is not published.

- [x] Fix B-18 to B-23 and the unreliable B-12 test
- [ ] Independent verification of the fixes in QA 1.7

## 07: Software architecture

- [ ] Review how downloads, queue, history and browser communication depend on the interface in the existing Python code.
- [ ] Evaluate Tauri 2, React and TypeScript in a small Windows prototype.
- [ ] Define the commands, progress messages and error responses between the interface and Python.
- [ ] Evaluate SQLite for settings and history. Record architecture decisions with their reasons.

Technology choices will be final only after the existing code and a Windows packaging trial have been evaluated.

## 08: Python engine integration

- [ ] Connect real media details and available formats from yt-dlp to the preview.
- [ ] Test the queue, parallel downloads, cancel and retry. Enable pause where it is supported.
- [ ] Verify cutting, converting and audio extraction with FFmpeg in Studio.
- [ ] Check links sent from the extension to the queue, and history records.
- [ ] Try the Windows installer on a clean system without Python.

## 09: GitHub project setup

- [x] Write the README with the animation, current screenshots and usage steps.
- [x] Decide on licensing for code and brand assets.
- [ ] Add installation steps once an installable version exists.
- [ ] Set the repository description, topics and social preview image.
- [ ] Prepare a contribution guide, security policy and issue templates.
- [ ] Automate tests and packaging with GitHub Actions. Publish verified installers with release notes.

## Known issues

### Fixed on `develop`, waiting for independent verification

B-18 and B-19 are also in v0.1.0-alpha.1. B-20 to B-22 were found in the unpublished browser extension prototype.

- [ ] **B-18:** In Studio, a notification could cover the export button and block a second mouse click in some window sizes.
- [ ] **B-19:** For a source with a fractional length, the Studio playback counter could briefly show more than the total.
- [ ] **B-20:** Without a desktop connection, a newer download request replaced the one that was waiting.
- [ ] **B-21:** Closing a message or menu cancelled the waiting request.
- [ ] **B-22:** A message could move the main buttons of the extension window.

B-23 and the B-12 failure in QA 1.6 were timing problems in the tests, not in the prototype.

### Fixed on `develop`, present in v0.1.0-alpha.1

These fixes were independently verified in QA 1.5 and will be part of a later release.

- [x] **B-11:** Incomplete clip times are accepted. `1:` is read as `01:00` and `:30` as `00:30`, in both the download preview and Studio.
- [x] **B-12:** If the end handle is moved earlier during Studio playback, the preview does not stop at the new end. Only the preview is affected, the export length is correct.
- [x] **B-13:** Studio widens ranges shorter than a second and shows fractional times rounded.
- [x] **B-14:** Returning to cutting in Studio can leave the playback position before the selected start.
- [x] **B-15:** Studio playback continues while another screen is open.

B-16 and B-17 were documentation issues: the release date and status in the changelog, and different test counts in the README, testing guide and badge. Both were also verified as fixed.

## Accessibility and narrow screens

- [ ] Make the full option summary on narrow cards readable by keyboard and touch. It is currently available only on mouse hover.
- [ ] Check the history table with a real screen reader in wide and narrow layouts (axe rule `th-has-data-cells`).
- [ ] Test the main flows from start to finish with a real screen reader.

## Candidates for later releases

- [ ] Mini window mode and a Ctrl+K command palette
- [ ] Turkish and English interface
- [ ] GitHub Pages product site
- [ ] Automatic updates and support for more operating systems
