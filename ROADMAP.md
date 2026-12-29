# VYWO roadmap

**Videos You Want, Offline.** Last updated 30 December 2026.

VYWO brings link-based media downloads, a download queue and basic media editing together in one desktop app.

**Current preview:** [v0.1.0-alpha.2](https://github.com/mhmtcanaykn/vywo/releases/tag/v0.1.0-alpha.2) was published as a pre-release on 30 December 2026. Its package matches the archive verified in QA 1.15. QA 1.14 passed all 901 tests in both Chrome and Edge on the source code, and QA 1.15 checked the package offline and gave a GO for the preparation of the final package. QA 1.11 also approved the README and the English Product Showcase. QA 1.8 gave a CONDITIONAL GO for a commit to `develop`, a GO for interface improvements and a NO-GO for the preparation of v0.1.0-alpha.2. QA 1.7 gave a GO decision for the browser extension prototype and the QA 1.6 fixes. The design of stages 06.3 to 06.5 was approved by the project owner on 27 December 2026. Stage 06.1 was completed on 27 December 2026. v0.1.0-alpha.1 was published on 26 December 2026. Stage 05 was approved on 26 December 2026. The current design is a starting point and may change in later releases. The prototype runs on sample data. A real download engine will be connected in stage 08.

## Stages

| No. | Stage | Status |
| --- | --- | --- |
| 01 | Brand identity | Done |
| 02 | Logos and icons | Done |
| 03 | GIF animation | Done |
| 04 | Download flow prototype | Done |
| 05 | Detailed desktop interface and user experience | Done |
| 06 | Browser extension design | 06.1 to 06.5 done, 06.6 reviewed up to QA 1.15 |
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

### v0.1.0-alpha.2: Desktop and Browser Extension Preview (published 30 December 2026)

Status: [Published Pre-release](https://github.com/mhmtcanaykn/vywo/releases/tag/v0.1.0-alpha.2). Interactive prototypes of the desktop app and the browser extension in English and Turkish, with sample data and no real downloads.

- [x] `VYWO-v0.1.0-alpha.2-preview.zip`, checked offline in a separate folder
- [x] Publish as a GitHub pre-release
- [x] Download the ZIP from GitHub again and verify its SHA-256 value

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

Fixes for B-11 to B-17 passed independent verification in QA 1.5 with a GO decision. The decision covered stage 06.1 and the move to 06.2. It did not approve an alpha.2 release. At the time of that review, Alpha.2 had not been published.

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

### 06.6: Independent QA

QA 1.6 reviewed stages 06.3 to 06.5 and gave a NO-GO decision for v0.1.0-alpha.2. QA 1.7 verified the fixes and gave a GO decision. At the time of that review, Alpha.2 had not been published.

- [x] Fix B-18 to B-23 and the unreliable B-12 test
- [x] Independent verification of the fixes in QA 1.7: GO

#### 06.6.4: English and Turkish interface (in review by the project owner)

- [x] Shared language files for both prototypes, English by default, Turkish kept
- [x] Language setting in the desktop app and the extension, applied without reloading
- [x] Fix B-25 to B-27
- [x] Documentation in [docs/INTERNATIONALIZATION.md](docs/INTERNATIONALIZATION.md)
- [ ] Review by the project owner
- [x] Independent verification in QA 1.8: CONDITIONAL GO for a commit, NO-GO for the preparation of alpha.2

#### QA 1.8 fixes and interface polish (verified in QA 1.9 and QA 1.10)

- [x] Fix B-28 to B-32
- [x] Sample media and folders in both languages
- [x] Notifications in the colours of the theme, a keyboard focus in the side menu that differs from the current page
- [ ] Visual review by the project owner
- [x] Independent verification in QA 1.9: GO for a commit and for the README and Product Showcase, CONDITIONAL GO for the preparation of alpha.2. B-29 was only partly fixed, and B-33 and B-34 were new.
- [x] Fix B-33, the condition of QA 1.9, and B-34
- [x] Independent verification in QA 1.10: GO for a commit, the Product Showcase and the preparation of alpha.2. Targeted tests: Chrome 390/390, Edge 390/390.

#### README and English Product Showcase (approved in QA 1.11)

- [x] English Product Showcase with still images and recordings of both prototypes
- [x] README with the alpha.2 images, separate from the published v0.1.0-alpha.1
- [x] Independent review in QA 1.11: GO for the README and the Product Showcase, CONDITIONAL GO for a commit because of B-35, GO for the preparation of alpha.2
- [x] Correct the documentation issues B-35 to B-37
- [x] Independent verification of these corrections in QA 1.13: GO for a commit and for the preparation of alpha.2

#### v0.1.0-alpha.2 package (verified in QA 1.15, published 30 December 2026)

The published v0.1.0-alpha.2 package matches the archive verified in QA 1.15.

- [x] Full test run with all 901 tests in QA 1.14: Chrome 901/901, Edge 901/901, with no failed, cancelled or skipped tests
- [x] Approval of the package preparation in QA 1.14: GO
- [x] Create the package and check both prototypes offline in an extracted copy. QA 1.15 checked it in Chrome and Edge: GO for package integrity, offline use, presentation and the preparation of the final package.
- [x] Prepare the final package. It is a byte-identical copy of the package checked in QA 1.15.
- [x] Publish the package as a GitHub pre-release on 30 December 2026.
- [x] Verify the ZIP downloaded from GitHub. Its SHA-256 value matches: `2c4c690f944abb9edeb76a1c73085264db370a35c2f69bed517b549c8a1eadb4`.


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

### Corrected documentation, verified in QA 1.13

Found in QA 1.11. None of them affects the prototypes.

- [x] **B-35:** The internationalization guide called all images in `docs/images` Turkish, although the alpha.2 images are in English.
- [x] **B-36:** The testing guide and the changelog did not separate the current number of tests from the last full run.
- [x] **B-37:** This roadmap was still waiting for QA 1.9.

### Fixed on `develop`, verified in QA 1.9 and QA 1.10

All were found in unpublished work. QA 1.9 verified B-25, B-28 and B-30 to B-32. QA 1.10 verified B-29, B-33 and B-34. B-31 and B-34 were gaps in the tests: a missing translation could go unnoticed if the page was reloaded afterwards, and the first test for this did not check the immediate recording on its own.

- [x] **B-25:** Changing the theme moved the keyboard focus out of the extension and closed an open extension window. QA 1.8 confirmed the fix for these cases and reported the remaining one as B-28.
- [x] **B-28:** The keyboard focus left the header of the bulk profile when it was opened or when the theme or language changed.
- [x] **B-29:** In a narrow preview at 150%, controls of the extension window were cut off and could not be reached.
- [x] **B-30:** After a language change, the text for screen readers stayed in the old language.
- [x] **B-32:** Four English texts were hard to read.
- [x] **B-33:** In a narrow preview at 150%, the label of the control with the keyboard focus could stay out of view. This was the remaining part of B-29.

### Fixed on `develop`, verified in QA 1.8

- [x] **B-26:** A very long message could push the main buttons out of the extension window.

B-27 was a wrong profile name in a test.

### Fixed on `develop`, verified in QA 1.7

B-18 and B-19 are also in v0.1.0-alpha.1. B-20 to B-22 were found in the browser extension prototype before its first release.

- [x] **B-18:** In Studio, a notification could cover the export button and block a second mouse click in some window sizes.
- [x] **B-19:** For a source with a fractional length, the Studio playback counter could briefly show more than the total.
- [x] **B-20:** Without a desktop connection, a newer download request replaced the one that was waiting.
- [x] **B-21:** Closing a message or menu cancelled the waiting request.
- [x] **B-22:** A message could move the main buttons of the extension window. Verified for all messages of the program. Artificially long text was left over as B-26.

B-23 and the B-12 failure in QA 1.6 were timing problems in the tests, not in the prototype.

### Fixed on `develop`, present in v0.1.0-alpha.1

These fixes were independently verified in QA 1.5 and are part of v0.1.0-alpha.2.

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
- [ ] GitHub Pages product site
- [ ] Automatic updates and support for more operating systems
