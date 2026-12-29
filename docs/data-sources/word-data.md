# Sources for word data

Research for Word Explorer (design document, section 4.2), December 2026. The question for every field: is there a source that is reliable, that Ayah may redistribute, and that fits Tanzil's text? This is not legal advice.

## Result

| Field | Best source | State |
|---|---|---|
| Root | Quranic Arabic Corpus 0.4 | Used since version 1.7.0 |
| Dictionary form (lemma) | Quranic Arabic Corpus 0.4 | The same |
| Part of speech and grammar | Quranic Arabic Corpus 0.4 | The same |
| Meaning in English | None | Every word-by-word translation found leads back to a copyrighted book |
| Transliteration | None | See below |

As the design document requires, a field without a source is left out.

## Quranic Arabic Corpus 0.4 (2011, Kais Dukes, University of Leeds)

<https://corpus.quran.com/download/>. Root, lemma and grammar for each word.

- **Licence.** The header of the file names the GNU GPL and adds terms that follow Tanzil's: verbatim copies are allowed, "CHANGING IT IS NOT ALLOWED", and "this annotation can be used in any website or application" with its source and a link. The notice must be reproduced "in all works derived from or containing substantial portion of this file".
- **Purpose.** The [FAQ](https://corpus.quran.com/faq.jsp) is narrower: "The data should be used purely for research", and not commercially. It also says that the aim is a corpus "available freely for non-commercial use". The project owner decided in December 2026 that Ayah fits both: it is free, without ads, paid features or sponsorship, and made for studying the Qur'an. The terms in the file itself allow use "in any website or application". The maintainers were not asked.
- **Accuracy.** The FAQ states about 99% for the morphology, after review by two annotators, and says that corrections continue. The release of 2011 is the last one on the site.
- **Fit.** It is built on Tanzil's text, version 1.0.2, and Ayah shows version 1.1. The two were compared word by word, see below.

### Comparison with Tanzil 1.1

The file was downloaded in December 2026 (SHA-256 `a1d12923815341face765083805d2148ed2d9f5cc3f7d6665219d887675d8c46`). Every word of it has a place in Ayah's text.

- **Number of words:** 77,429 in the corpus, and 77,433 in Tanzil's text, counted by spaces, without pause signs and without the basmalah above a surah. The corpus counts four pairs as one word: بَعْدَ مَا in 2:181, 8:6 and 13:37, and إِلْ يَاسِينَ in 37:130.
- **Spelling:** in the 77,383 words of the other ayahs:

| Result | Words |
|---|---|
| The same characters | 71,347 |
| Only the connecting line (tatweel) is missing in the corpus | 5,719 |
| A hamza above the connecting line, written as a letter in the corpus (ٱلْـَٔاخِرَةِ, ٱلْءَاخِرَةِ) | 277 |
| A small yeh above the connecting line, written as an ordinary small yeh in the corpus | 38 |
| One letter more in the corpus: يَـٰصَـٰحِبَىِ in 12:39 and 12:41 | 2 |

`scripts/generate-data/words.ts` knows these differences and no others: with any other one, it stops. Ayah always shows Tanzil's text, and takes only the information about the words from the corpus.

- **Counts:** 1,642 roots and 4,832 dictionary forms. 49,967 words have a root. The number of words of seven roots (أله، رحم، شيأ، صوم، علم، قول، كتب) is the same as on the website of the corpus.
- **Display:** Ayah leaves out the doubling of the first letter that some dictionary forms have in the corpus (رَّحْمَٰن), because it comes only from the article in front of the word.

## MASAQ, version 6 (2024, University of Jordan and others)

<https://data.mendeley.com/datasets/9yvrzxktmr>. Grammar, syntax and an English meaning for each word part.

- **Licence.** CC BY-NC 3.0. Some summaries say CC BY, but the publisher's record says non-commercial.
- **No roots and no lemmas**, which are the centre of Word Explorer.
- **Fit.** 77,411 words. The number of words differs from Ayah's text in 23 ayahs. In the others, 76,512 words have the same consonants and 457 are written differently, for example يَـٰٓأَيُّهَا and يَاأَيُّهَا.
- **The meanings are not independent.** In a sample of 84 words (all that the corpus website shows on its pages for 1:1, 18:60, 55:1 and 78:1), all 84 have the same wording as the Quranic Arabic Corpus.

## Meanings

The [credits](https://corpus.quran.com/contact.jsp) of the Quranic Arabic Corpus say that its word-by-word translation is "derived from work originally compiled by Shehnaz Shaikh and Kausar Khatri". That book is from 2007 and is sold; a copy found online says "All rights reserved". A scan on the Internet Archive is marked as public domain by the person who uploaded it, which proves nothing. Neither the corpus nor MASAQ shows a permission from the authors, so their licences may not cover the meanings.

John Penrice's *A Dictionary and Glossary of the Koran* (London, 1873) is out of copyright. It is arranged by root, with meanings and references to ayahs. It would need a transcription from scans, like Pickthall's translation. Its automatic text is poor, and its references follow Flügel's ayah numbers, not the Kufan ones. It also shows the scholarship and language of its time.

## Other sources

| Source | Finding |
|---|---|
| Extended Quranic Treebank (2025, <https://data.mendeley.com/datasets/rk96pn66m4>) | CC BY 4.0, with roots and lemmas. But its description names the Quranic Arabic Corpus as a source, so its label does not replace the terms of the corpus. Its file could not be downloaded |
| QuranMorph (2025, Birzeit University, [paper](https://arxiv.org/abs/2506.18148)) | Dictionary forms and parts of speech, annotated by three linguists. The paper does not mention roots. The paper is CC BY 4.0, but the terms of the data could not be read, because the university's website could not be reached |
| Q-RAN | Built on the Quranic Arabic Corpus, see the design document |
| Quranic Universal Library | The question about the terms of its word meanings is [open](https://github.com/TarteelAI/quranic-universal-library/issues/638) according to a search result; not read directly |

## Transliteration

The transliteration on the corpus website is not in the terms of the downloadable file that could be read. It could be produced from Tanzil's text by documented rules, but such rules must handle assimilation, silent letters and pauses, and someone qualified would have to review them. It is left out for now.

## Decisions

1. Word Explorer has roots, dictionary forms and grammar, and all ayahs with the same root. It has no meanings and no transliteration. Pickthall's translation of the whole ayah stays available.
2. The original file is kept unchanged next to Tanzil's files, and its checksum is verified.
3. The data has its own files, its own folder and its own license, separate from the MIT-licensed code.
