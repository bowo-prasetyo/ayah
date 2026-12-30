# Third-Party Notices

The MIT license in `LICENSE` covers Ayah's source code only. The materials below keep their own terms.

## Tanzil Qur'an Text

- **Source:** [Tanzil Project](https://tanzil.net/), version 1.1 (Uthmani and Simple Clean)
- **Files:** `public/data/quran/source/tanzil-uthmani.txt`, `public/data/quran/source/tanzil-simple-clean.txt`, and the files generated from them in `public/data/quran/surahs/` and `public/data/quran/search/`
- **License label:** Creative Commons Attribution 3.0, together with the provider's own terms below
- **Use in this project:** The text is redistributed word for word. The generated files arrange the same text in JSON. They do not change it.

The original notice, included in every file above, reads:

```text
# PLEASE DO NOT REMOVE OR CHANGE THIS COPYRIGHT BLOCK
#====================================================================
#
#  Tanzil Quran Text (Uthmani, Version 1.1)
#  Copyright (C) 2007-2026 Tanzil Project
#  License: Creative Commons Attribution 3.0
#
#  This copy of the Quran text is carefully produced, highly 
#  verified and continuously monitored by a group of specialists 
#  at Tanzil Project.
#
#  TERMS OF USE:
#
#  - Permission is granted to copy and distribute verbatim copies 
#    of this text, but CHANGING IT IS NOT ALLOWED.
#
#  - This Quran text can be used in any website or application, 
#    provided that its source (Tanzil Project) is clearly indicated, 
#    and a link is made to tanzil.net to enable users to keep
#    track of changes.
#
#  - This copyright notice shall be included in all verbatim copies 
#    of the text, and shall be reproduced appropriately in all files 
#    derived from or containing substantial portion of this text.
#
#  Please check updates at: http://tanzil.net/updates/
#
#====================================================================
```

### Open questions

These have not been clarified with the Tanzil Project. This notice does not interpret them, and is not legal advice.

1. CC BY 3.0 normally permits adaptations, but the terms above do not allow the text to be changed.
2. The terms above allow use in "any website or application", while the project's [FAQ](https://tanzil.net/docs/faq) says of its resources: "They are available for non-commercial purposes."

Ayah itself does not depend on the answers: it never changes the text, and it is free, with no advertising, paid features, or sponsorship.

If you reuse this text, and especially if you plan to change it or use it commercially, check the terms with the Tanzil Project yourself.

## Tanzil Qur'an Metadata

- **Source:** [Tanzil Project](https://tanzil.net/docs/quran_metadata), version 1.0
- **Files:** `public/data/quran/source/tanzil-quran-data.xml` and `public/data/quran/metadata.json`, which is a conversion of it to JSON. `public/data/quran/pages.json` is made from its page starts, with 25 of 604 changed to follow the King Fahd Complex's Hafs text 3.0. `public/data/quran/divisions.json` is made from its quarters of the hizbs, with 1 of 240 changed to follow the signs in the text
- **Copyright:** (C) 2008-2009 Tanzil.info
- **License:** Declared in the file as `cc-by`, without a version. The second question above also applies to this file.

## Quranic Arabic Corpus

- **Source:** [Quranic Arabic Corpus](http://corpus.quran.com), morphology, version 0.4 (2011)
- **Files:** `public/data/words/source/quranic-corpus-morphology-0.4.txt`, the original file, unchanged, and `public/data/words/words.json`, which is made from it: the same parts of speech, features, dictionary forms and roots in another format, with the length of each part in Tanzil's text
- **Copyright:** (C) 2011 Kais Dukes
- **License:** GNU General Public License, as named in the file, without a version. Version 3 is included as `public/data/words/LICENSE.txt`, because the [website of the corpus](https://corpus.quran.com/license.jsp) shows it. The file adds these terms:

```text
#  - Permission is granted to copy and distribute verbatim copies
#    of this file, but CHANGING IT IS NOT ALLOWED.
#
#  - This annotation can be used in any website or application,
#    provided its source (the Quranic Arabic Corpus) is clearly
#    indicated, and a link is made to http://corpus.quran.com to enable
#    users to keep track of changes.
#
#  - This copyright notice shall be included in all verbatim copies
#    of the text, and shall be reproduced appropriately in all works
#    derived from or containing substantial portion of this file.
```

The project's [FAQ](https://corpus.quran.com/faq.jsp) is narrower: it asks to use the data for research and not commercially. Ayah is free, with no advertising, paid features, or sponsorship. If you want to use the data commercially, ask the authors. This is not legal advice.

The data stays in files of its own and is not part of Ayah's source code, which remains under the MIT License.

## Pickthall's English translation

- **Work:** *The Meaning of the Glorious Koran*, translated by Marmaduke Pickthall, first edition, 1930
- **Files:** `public/data/translations/en/pickthall-1930/`, transcribed for Ayah from [scans of the book](https://archive.org/details/dli.ministry.16944). The method and the changes are described in the README of that folder
- **Rights:** Public domain in the United States, and where copyright ends 70 years or less after the author's death (1936). Other countries may differ, and some protect an author's right to be named after copyright has ended. Please name the translator and the edition everywhere. This is not legal advice

## Subject index of the same book

- **Work:** General Index and Index of Legislation of *The Meaning of the Glorious Koran*, translated by Marmaduke Pickthall, first edition, 1930
- **Files:** `public/data/themes/pickthall-1930-index/`, transcribed for Ayah from [scans of the book](https://archive.org/details/dli.ministry.16944). The method and the changes are described in the README of that folder
- **Rights:** Public domain in the United States. The book does not say who made the index, so the rights in other countries have not been verified. Please name the book, its translator and the edition everywhere. This is not legal advice

## Indonesian and Japanese translations from QuranEnc.com

- **Work:** Indonesian translation of the meanings of the Qur'an, issued by the Ministry of Religious Affairs of the Republic of Indonesia, developed under the supervision of Rowwad Translation Center
- **Publisher and source:** [QuranEnc.com](https://quranenc.com/en/browse/indonesian_affairs), version 1.0.1
- **Files:** `public/data/translations/id/quranenc-indonesian-affairs/`: QuranEnc's file, unchanged, and `translation.json`, which has the same text and footnotes in another format

- **Work:** Japanese translation of the meanings of the Qur'an by Saeed Sato, developed under the supervision of Rowwad Translation Center
- **Publisher and source:** [QuranEnc.com](https://quranenc.com/en/browse/japanese_saeedsato), version 1.0.13
- **Files:** `public/data/translations/ja/quranenc-saeed-sato/`, in the same way

Both are not under the MIT License. QuranEnc's terms read:

```text
Contents of the translations can be downloaded and re-published, with the following terms and conditions:
No modification, addition, or deletion of the content.
Clearly referring to the publisher and the source (QuranEnc.com).
Mentioning the version number when re-publishing the translation.
Notifying the source (QuranEnc.com) of any note on the translation.
Updating the translation according to the latest version issued from the source (QuranEnc.com).
Inappropriate advertisements must not be included when displaying translations of the meanings of the Noble Quran.
```

## Scheherazade New

- **Source:** [Scheherazade New](https://software.sil.org/scheherazade/) by SIL Global, version 4.500, Regular, as packaged in `@expo-google-fonts/scheherazade-new` 0.4.3
- **File:** `public/fonts/scheherazade-new/scheherazade-new-regular.woff2`, the complete font from that package, only compressed to WOFF2. No characters or features were removed: "Scheherazade" is a reserved name, which a modified font may not use
- **Copyright:** 1994-2026, SIL Global, with Reserved Font Names "Scheherazade" and "SIL"
- **License:** SIL Open Font License 1.1, included as `public/fonts/scheherazade-new/OFL.txt`

## Amiri (logo lettering)

The words “Ayah” and “آية” in the logo are outlines of Amiri Bold, from [The Amiri Project](https://github.com/aliftype/amiri), which is under the SIL Open Font License 1.1. The font itself is not included. The medallion and the letter in it were drawn for Ayah.

## Libraries

The build writes the licenses of the libraries it bundles to `licenses.md`, which the "About Ayah" page links to. The service worker contains [Workbox](https://github.com/GoogleChrome/workbox), under the MIT License in `public/workbox-license.txt`.
