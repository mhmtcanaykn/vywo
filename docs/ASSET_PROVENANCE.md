# Asset provenance

This document records where the source code and assets of VYWO come from, as far as this is known. It was prepared on 2026-12-28 against commit `e28417a` on the `develop` branch.

It is a factual record, not legal advice, a legal opinion or a license. It does not change the terms in [LICENSE](../LICENSE) or [BRAND_USAGE.md](../BRAND_USAGE.md). Third-party material is listed in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

## How to read this document

| Label | Meaning |
| --- | --- |
| **Owner statement** | Declared by the project owner. Not independently verified. |
| **Repository evidence** | Observed in the files or the Git history. It shows what the files contain, not who holds rights in them. |
| **Not verified** | No sufficient record was found, or no check was made. |

## Project ownership

**Owner statement**

- The project owner is Mehmet Can Aykan.
- The project is independently developed and maintained by Mehmet Can Aykan, as a personal project.
- Development and design processes included AI-assisted tools.
- No other person has contributed to the project.

**Repository evidence**

- `LICENSE` and `BRAND_USAGE.md` name Mehmet Can Aykan in their copyright notices.
- The Git history up to the reviewed commit has one author identity, `mhmtcanaykn`. The first commit is dated 2026-12-26.

**Not verified**

- A Git author identity does not prove authorship, and the history does not document work done before the first commit.
- No employment, client or other agreement that could affect ownership was reviewed.
- This document makes no claim of exclusive copyright ownership.

## Source code provenance

**Owner statement**

- The source code was created within the scope of this project.
- No code was copied from other GitHub projects.

**Repository evidence**

- The prototypes in `VYWO/06_UI_Design` use plain HTML, CSS and JavaScript. No bundled third-party library or externally loaded script was found.
- A keyword search of the tracked files found no third-party copyright header or attribution comment in the source code.
- The test suite in `tests` uses two external packages, which are listed in the third-party notices and are not committed.

**Not verified**

- No code similarity or plagiarism scan was performed. The absence of attribution comments does not prove that code is original.

## Brand identity and logo

**Owner statement**

- The logo and the brand design were produced for this project.

**Repository evidence**

- The V/W monogram is a single five-point line in an SVG path. The same path is used in the primary logo, the app icon and the interface prototypes.
- Letters in the wordmark and slogan logos are stored as vector outlines.
- The logos, app icons and extension icons are in `VYWO/02_Logos`, `VYWO/03_App_Icons` and `VYWO/04_Browser_Extension`. Website versions are in `VYWO/07_Website`.

**Not verified**

- The typeface behind the outlined letters is not recorded in the files.
- No trademark search was performed, and no similarity check against existing marks was made.
- No trademark registration or application is documented in the repository. Nothing in this document should be read as a claim that the VYWO name or logo is registered.

## Interface icons

**Repository evidence**

- The interface icons are inline SVG symbols in `Desktop_App.html` (30 icons) and `Browser_Extension.html` (24 icons). The two files share 16 icons with identical path data.
- No icon library is included as a file or dependency, and no icon library is credited in the source.
- `BRAND_USAGE.md` describes them as "interface icons drawn in the code".

**Not verified**

- The owner statements do not address the interface icons separately.
- The icons depict common interface symbols. Their path data was not compared with published icon sets.

## Sample media illustrations

**Owner statement**

- The sample media illustrations were created for this project.

**Repository evidence**

- The nine illustrations are SVG drawings written directly in `VYWO/06_UI_Design/Desktop_App/samples.js`. They contain no embedded photographs or external images.
- The browser extension prototype reuses them.
- Sample titles, links, sizes and progress values are demonstration data. Sample links use the reserved names `example.org` and `.example`.

**Not verified**

- No reference material used for the illustrations is recorded, and no image similarity search was performed.

## Product Showcase assets

**Repository evidence**

- The showcase files are in `VYWO/05_GitHub/Product_Showcase`. This folder was not tracked by Git at the reviewed commit.
- Its `ASSETS.md` files state that the interface views are screenshots or recordings of the VYWO prototypes, with sample data, and that no screen was redrawn.
- The accompanying scripts capture the prototypes in a browser, lay out the still images and assemble the animations.
- The 12 files in `docs/images/alpha-2` are byte-for-byte copies of files in the showcase folder.
- The showcase images contain the VYWO name, the logo, the sample illustrations and text set in the included fonts.

**Not verified**

- The images were not generated again to confirm that the scripts produce the committed files.
- The capture method of `docs/images/home-dark.png` and `docs/images/home-light.png` is not recorded in the files reviewed.

## Fonts

The fonts are third-party works. They are not claimed as VYWO assets.

**Repository evidence**

- Inter and JetBrains Mono are included as WOFF2 files, in Latin and Latin Extended subsets, in `VYWO/06_UI_Design/Desktop_App/fonts`.
- The SIL Open Font License 1.1 texts are stored beside them: [Inter](../VYWO/06_UI_Design/Desktop_App/fonts/Inter-OFL.txt) and [JetBrains Mono](../VYWO/06_UI_Design/Desktop_App/fonts/JetBrainsMono-OFL.txt).
- `Brand_Guidelines.pdf` embeds subsets of Inter Regular and Inter Bold.

**Not verified**

- The download source, the exact font versions and the tool used to create the subsets are not recorded.

## Asset creation methods

The table lists only what the files or existing project documents show.

| Asset | Method on record | Basis |
| --- | --- | --- |
| Logos, app icons, mock-ups | SVG source files. The tracked PNG versions name Inkscape as the exporting software. | SVG files and PNG metadata |
| `Brand_Guidelines.pdf` | Generated with the ReportLab PDF Library | PDF metadata |
| Interface icons | SVG path data in HTML | Source files |
| Sample media illustrations | SVG drawings in JavaScript | Source file |
| Showcase still images | Browser captures arranged in HTML layouts | `ASSETS.md` and scripts |
| Showcase animations | Browser recordings assembled with Pillow | `ASSETS.md` and scripts |
| Slogan animation (GIF and WebP) | Not recorded | None found |
| README badges (SVG) | Not recorded. Their layout resembles the output of common badge generators. | File contents |

### AI-assisted tools

**Owner statement**

- Development and design processes included AI-assisted tools.

**Not verified**

- The statement applies to the development and design processes in general. It does not identify which files or assets were created with such tools, or the extent of human input in each of them.
- The effect of AI assistance on copyright protection varies by jurisdiction and was not assessed. This document draws no conclusion about it.

## Verification status and limitations

| Subject | Owner statement | Repository evidence | Independent verification |
| --- | --- | --- | --- |
| Project ownership | Yes | Consistent, limited | None |
| Use of AI-assisted tools in development and design | Yes | Not assessed per file | None |
| No other human contributors | Yes | Consistent, limited | None |
| Source code origin | Yes | Consistent, limited | None |
| Logo and brand design | Yes | Limited | None |
| Interface icons | Not addressed separately | Limited | None |
| Sample media illustrations | Yes | Consistent, limited | None |
| Product Showcase | Not addressed separately | Method documented | None |
| Font licenses | Not applicable | License texts present | Font files not compared with the original releases |

- The review was limited to reading the files, their metadata and the Git history. No legal review, similarity scan or trademark search took place.
- "Consistent" means that nothing found in the review contradicts the statement. It does not mean that the statement is proven.
- The open points above should be resolved, or knowingly accepted, before the project license is changed.
- This document should be updated when assets, dependencies, contributors or the project license change.
