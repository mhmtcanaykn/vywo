# Third-party notices

The material below is not covered by the VYWO MIT License. Each item keeps its own license.

## Distributed fonts

These font files are included in this repository and in release packages.

| Component | Copyright | License |
| --- | --- | --- |
| [Inter](https://github.com/rsms/inter), Latin and Latin Extended web fonts | 2020 The Inter Project Authors | SIL Open Font License 1.1, full text in [Inter-OFL.txt](VYWO/06_UI_Design/Desktop_App/fonts/Inter-OFL.txt) |
| [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), Latin and Latin Extended web fonts | 2020 The JetBrains Mono Project Authors | SIL Open Font License 1.1, full text in [JetBrainsMono-OFL.txt](VYWO/06_UI_Design/Desktop_App/fonts/JetBrainsMono-OFL.txt) |

The fonts and their license texts are in `06_UI_Design/Desktop_App/fonts`, which is inside the `VYWO` folder in the repository. `Brand_Guidelines.pdf` embeds parts of Inter.

The upstream font versions are not recorded in the repository and have not been verified.

### SIL Open Font License 1.1

The license files linked above contain the full and authoritative terms. In summary:

- The fonts may be used, modified and redistributed, including together with other software.
- The fonts may not be sold by themselves.
- Each copy of the fonts must include the copyright notice and the license text. Keep the license texts with the fonts when you redistribute them.
- The fonts and modified versions of them must remain under the same license. This does not apply to documents created with the fonts.

## External JavaScript runtime dependencies

None. The prototypes use plain HTML, CSS and JavaScript. They do not include or load an external JavaScript library.

yt-dlp and FFmpeg are named in the interface as part of the planned product. Neither is included or used in this version, so neither is a dependency.

## Development and testing dependencies

These packages are installed by npm to run the tests. They are not included in the repository or in release packages. They are declared in [tests/package.json](tests/package.json), and the versions below are from [tests/package-lock.json](tests/package-lock.json).

| Package | Version | License |
| --- | --- | --- |
| [playwright-core](https://github.com/microsoft/playwright) | 1.66.1 | Apache License 2.0 |
| [axe-core](https://github.com/dequelabs/axe-core) | 4.14.1 | Mozilla Public License 2.0 |

Both packages contain further third-party components. Their license and notice files are installed with them in `tests/node_modules`.
