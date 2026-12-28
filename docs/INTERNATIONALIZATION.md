# Internationalization

Both prototypes, `Desktop_App.html` and `Browser_Extension.html`, are available in English and Turkish. English is the default. This document describes how that works, how to add a language, and what the real desktop app can take over.

## Architecture

| File in `VYWO/06_UI_Design/Locales` | Purpose |
| --- | --- |
| `en.js` | English texts. Also the fallback for every other language. |
| `tr.js` | Turkish texts with the same keys |
| `i18n.js` | Language choice, texts, plurals, numbers, dates, and translation of page elements |

The files are plain scripts and not modules or JSON. Browsers refuse `import` and `fetch` for pages opened by double-clicking (`file://`), and the prototypes must work that way. There is no dependency, build step, server or network request.

Both pages load the three files in the head. `i18n.js` creates one object, `VYWO_I18N`, which all other scripts use.

### Messages instead of text

Program state never holds finished text. It holds a message: `{ key, params }`. The text is made when the message is drawn. This is why open errors, notifications, questions and log entries change their language together with the rest.

```js
const note = { key: 'outbox.cancelledOne', params: { title: job.title } };
VYWO_I18N.say(note); // "Request cancelled: …" or "İstek iptal edildi: …"
```

- A parameter can be another message, or a function that is read while drawing. Sizes use this, because `1.5 GB` becomes `1,5 GB`.
- An array of messages becomes several sentences.
- Program logic compares states such as `waiting`, never text.

`engine.js` and `model.js` do not know which language is active. They only produce messages.

### Main functions

| Function | Purpose |
| --- | --- |
| `t(key, params)` | Text |
| `html(key, params)` | The same text, escaped for an HTML template |
| `say(message)` | Text of a message, an array of messages or a plain string |
| `set(element, message)` | Shows a message in an element and keeps it translated |
| `bytes`, `speed`, `percent`, `number`, `date`, `time` | Formatted values |
| `setMode('en' \| 'tr' \| 'system')` | Changes the language. Returns whether the visible language changed. |
| `on(fn)` | Calls `fn` after the visible language has changed |

### Page elements

```html
<h1 data-i18n="download.title">New Download</h1>
<button data-i18n-attr="aria-label=window.minimize title=window.minimize">…</button>
<small data-i18n="extensions.bridgeNote">… <span data-i18n-slot="address">127.0.0.1:47892</span> …</small>
```

`data-i18n-slot` marks a child element that stands for a placeholder. The language file decides where in the sentence it goes. Translations are only written as text nodes and attribute values, so they can never become HTML.

### When the language changes

1. `<html lang>` is updated.
2. Marked elements are translated in place.
3. Listeners redraw what is built from state.

Nothing is reloaded or mounted again. Form values, open screens, the queue, waiting requests, progress, the player position, the theme and the keyboard focus are kept.

## Language choice

| Setting | Result |
| --- | --- |
| Nothing saved, or a damaged value | English, whatever the system language is |
| English or Türkçe | That language, whatever the system language is |
| System default | The browser language if there is a dictionary for it, otherwise English. Only the first part counts, so `tr` and `tr-TR` are Turkish and `en-GB` is English. |

The setting is **Settings > Appearance** in the desktop prototype and in the extension window. The extension preview has the same choice in its toolbar. The names "English" and "Türkçe" are the same in every language, and the label shows both words, so the setting can be found in a language one cannot read.

| Prototype | Storage |
| --- | --- |
| Desktop | `localStorage`, key `vywo-language` |
| Extension | `localStorage`, field `language` in `vywo-extension`. Resetting the extension settings keeps the language. |

Without storage the prototypes start in English and the language can still be changed until the page is closed.

The popup, the video button and the simulated desktop inside `Browser_Extension.html` share one preference. The two HTML files do not. For `file://` pages each browser decides whether two files see the same storage, so the prototypes do not rely on it. The real extension and app need to exchange the preference over their connection if they should match.

## Fallback

1. The text in the active language.
2. The English text, with English plural rules.
3. The key itself. It is readable enough to report, and never empty, `undefined` or `null`.

Every miss is collected in `VYWO_I18N.missing`. All browser tests fail if this list is not empty.

## Rules for keys and texts

- Keys have the form `group.name`, in English, for example `queue.pauseAll`. The name describes the purpose, not the wording.
- Each key belongs to one meaning. Two places that only happen to share a word get two keys.
- Placeholders are `{name}`. Every language must use the same ones.
- A text that depends on a number is `{ one: '…', other: '…' }` and uses `{count}`. `Intl.PluralRules` picks the form.
- Never join translated parts into a sentence. Use a placeholder.
- No HTML in texts.
- Escape with `html()` whenever a text goes into an HTML template.

Some keys are put together from a state, for example `state.${job.state}`. Search for the group name if a whole key cannot be found in the sources.

## Numbers, dates and times

`Intl` formats everything with the locale of the dictionary. The formatters are cached. Calculations always use the raw numbers.

| | English | Turkish |
| --- | --- | --- |
| Size | 1.5 GB | 1,5 GB |
| Percentage | 42% | %42 |
| Time of day | 4:04 PM | 16:04 |
| Date | Saturday, December 5 | 5 Aralık Cumartesi |

Media durations are not dates. They stay `mm:ss` or `h:mm:ss` in every language, with a point before fractions (`00:01.5`), because users type them in this form.

## Terminology

| Turkish | English | Note |
| --- | --- | --- |
| Yeni indirme | New Download | |
| İndirmeler | Downloads | |
| Kuyruk | Queue | |
| Kütüphane | Library | |
| Geçmiş | History | |
| Eklentiler | Extensions | |
| Ayarlar | Settings | |
| Hızlı indir | Quick Download | |
| Masaüstünde aç | Open in Desktop App | **Open in App** where two buttons share a narrow row. The full name is the tooltip. |
| VYWO ile indir | Download with VYWO | |
| Yapıştır | Paste Link | |
| Medya bulunamadı | No Media Found | |
| Bağlanıyor | Connecting | |
| Bağlantı kesildi, Bağlantı yok | Disconnected | |
| Gönderilmeyi bekleyen | Pending Requests | Requests the desktop has not confirmed |
| Sırada | Queued | Items in the desktop queue. Not "Pending", so the two waiting lists cannot be confused. |
| Yeniden dene | Retry | |
| Duraklat, Sürdür | Pause, Resume | |
| Tümünü sürdür | Resume All | |
| İptal et | Cancel | |
| Vazgeç | Cancel | English uses one word for leaving a dialog and stopping a download |
| Dışa aktar | Export | |
| Kes, Dönüştür | Trim, Convert | The result of trimming is a "clip" |
| Yalnızca ses | Audio Only | |
| En iyi mevcut | Best Available | "Best" in the small video menu |
| En iyi kalite | Best Quality | Profile |
| Veri tasarrufu | Data Saver | |
| Dengeli | Balanced | |
| Özel profil | Custom Profile | |
| Tamamlandı | Completed | |
| İndirildi | Downloaded | State of one item in the extension |
| Başarısız | Failed | |
| Kalan süre | Time Remaining | Shown as "03:12 left" |
| Tahmini boyut | Estimated Size | Shown as "about 320 MB" or "~320 MB" |
| Açık tema, Koyu tema | Light, Dark | |
| Son kullanılan profil | Last Used Profile | |
| Toplu ekle | Add Multiple Links | |
| Son 14 işlem | 14 Recent Activities | |
| Yarım kalan | Incomplete | Filter in the history |
| Tam karede | Frame-accurate | Trim method in Studio |
| Oturum açtım, yeniden tara | Scan Again | |

English buttons and headings use title case. Labels, switches, menus of the preview and sentences use sentence case.

**Not translated:** the VYWO name, the slogan "Videos You Want, Offline.", product and format names, what users type, file names, folders users choose, addresses, and the titles of real media.

**Sample data:** titles, channels and folders of the built-in sample media are messages with keys that start with `sample.`, used by both prototypes. They exist only so that the previews read naturally in each language. The real app must show media titles as they come from the source. Media are always identified by `key`, never by title, so a language change does not affect the queue, its order or the duplicate check. A sample folder follows the language until the user chooses one. The name of a file exported in Studio is fixed at the export.

## Adding a language

1. Copy `Locales/en.js` to, for example, `de.js`. Change `en` in the first statement to `de`, then `name` to the name of the language in that language, and `locale` to `de-DE`.
2. Translate the texts. Add the plural forms the language needs, such as `few` and `many`.
3. Load the file in the head of both HTML files, before `i18n.js`.
4. Add the language to `tests/i18n.test.js` and run the tests. Check the layout in narrow windows.

The language then appears in all settings and is found by "System default". Languages written from right to left also need work on the layout.

### Announcements

Texts for screen readers go into one live region, `#live`. A language change empties it. The visible message changes its language, and saying it again would announce the same event twice. An announcement that is still waiting is made once, in the new language.

## Tests

| File | Scope |
| --- | --- |
| `i18n.test.js` | Same keys, placeholders and plural forms, unused and undefined keys, fallback, system language, formats. No browser. |
| `language.test.js` | Desktop prototype: first start, choice, storage, kept state, focus, 100 changes |
| `extension-language.test.js` | Extension: the same, and focus (B-25) and long messages (B-26) |
| `samples.test.js` | Sample data in both languages, user input, media keys, duplicates and queue order |
| `qa18.test.js` | Focus, announcements, recording of missing translations, corrected English texts |
| `layout.test.js`, `axe.test.js`, `extension-states.test.js` | Every screen in both languages. In English they also search for texts that are still Turkish. |

The test runners always set the language. The older suites check Turkish texts and therefore run in Turkish. New tests find controls by `data-` attributes and ids, or by accessible names for both languages.

## Moving to the real app

| Part | Later use |
| --- | --- |
| Dictionaries, key rules and terminology | As they are, or exported to JSON |
| Messages with key and parameters | As they are. Python should send error codes and parameters, not sentences. |
| Fallback, plural and format rules | As they are. They depend only on `Intl`. |
| `data-i18n` attributes | Only if the interface stays plain HTML. A component framework redraws by itself. |
| Loading by script tags | Replace with modules |
| `localStorage` | Settings storage of the app, `chrome.storage` in the extension |

## Current limits

- The two prototypes do not share the language.
- Technical error output, for example from yt-dlp, is shown as it is. Only its explanation is translated.
- Search in the library and history ignores case and accents in the same way for all languages.
- The static mock-ups, `Download_Flow.html`, `docs/images/home-dark.png` and `docs/images/home-light.png` are still in Turkish. The Alpha.2 images in `docs/images/alpha-2` use English, and the language-switching demo shows both languages.
- Texts have not been reviewed by a native English speaker or tested with a real screen reader.
