# VYWO roadmap

**Videos You Want, Offline.** Last updated 27 December 2026.

VYWO brings link-based media downloads, a download queue and basic media editing together in one desktop app.

**Next goal:** stage 06.2, Browser Extension UI/UX Design. Stage 06.1 was completed on 27 December 2026. v0.1.0-alpha.1 was published on 26 December 2026. Stage 05 was approved on 26 December 2026. The current design is a starting point and may change in later releases. The prototype runs on sample data. A real download engine will be connected in stage 08.

## Stages

| No. | Stage | Status |
| --- | --- | --- |
| 01 | Brand identity | Done |
| 02 | Logos and icons | Done |
| 03 | GIF animation | Done |
| 04 | Download flow prototype | Done |
| 05 | Detailed desktop interface and user experience | Done |
| 06 | Browser extension design | 06.1 done, 06.2 next |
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

### 06.2: Browser Extension UI/UX Design (next, not started)

- [ ] Show detected media, the selected profile and the desktop connection status in the extension window.
- [ ] Design the quick download and open-in-desktop flows.
- [ ] Show what the user can do when the app is closed or no media is found.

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

### Open improvements, to be evaluated before v0.1.0-alpha.2

QA 1.5 found these two issues. Neither blocked the completion of stage 06.1.

- [ ] **B-18 (medium):** In Studio, a notification can cover the export button and block a second mouse click in some window sizes. The notification stays while the pointer is over it. The first export works. Closing the notification, or using Tab and Enter, also works.
- [ ] **B-19 (low):** For a source with a fractional length, the Studio playback counter can briefly show more than the total. A 0.75 second source shows `00:01 / 00:00.75` while playing. The source and export lengths are correct.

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
