# Sources for word data

Research for Word Explorer (design document, section 4.2), December 2026. The question for every field: is there a source that is reliable, that Ayah may redistribute, and that fits Tanzil's text? This is not legal advice.

## Result

| Field | Best source | State |
|---|---|---|
| Root | Quranic Arabic Corpus 0.4 | Usable, if its maintainers confirm the terms |
| Dictionary form (lemma) | Quranic Arabic Corpus 0.4 | The same |
| Part of speech and grammar | Quranic Arabic Corpus 0.4 | The same |
| Meaning in English | None | Every word-by-word translation found leads back to a copyrighted book |
| Transliteration | None | See below |

As the design document requires, a field without a source is left out.

## Quranic Arabic Corpus 0.4 (2011, Kais Dukes, University of Leeds)

<https://corpus.quran.com/download/>. Root, lemma and grammar for each word.

- **Licence.** The header of the file names the GNU GPL and adds terms that follow Tanzil's: verbatim copies are allowed, "CHANGING IT IS NOT ALLOWED", and "this annotation can be used in any website or application" with its source and a link. The notice must be reproduced "in all works derived from or containing substantial portion of this file".
- **Open question.** The [FAQ](https://corpus.quran.com/faq.jsp) says something narrower: "The data should be used purely for research", and not for commercial purposes. The GPL itself has neither limit. Ayah is not commercial, but it is not research either. Only the maintainers can settle this.
- **Accuracy.** The FAQ states about 99% for the morphology, after review by two annotators, and says that corrections continue. The release of 2011 is the last one on the site.
- **Fit.** It is built on Tanzil's text. It counts 77,429 words, and Ayah's text has 77,433, counted by spaces and without the basmalah above a surah. The differing places are not known yet, because the file has not been downloaded: the site asks for an e-mail address and agreement to the licence.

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
| Extended Quranic Treebank (2025, <https://data.mendeley.com/datasets/rk96pn66m4>) | CC BY 4.0, with roots and lemmas. But its description names the Quranic Arabic Corpus as a source, so its label cannot settle the open question above. Its file could not be downloaded |
| QuranMorph (2025, Birzeit University, [paper](https://arxiv.org/abs/2506.18148)) | Dictionary forms and parts of speech, annotated by three linguists. The paper does not mention roots. The paper is CC BY 4.0, but the terms of the data could not be read, because the university's website could not be reached |
| Q-RAN | Built on the Quranic Arabic Corpus, see the design document |
| Quranic Universal Library | The question about the terms of its word meanings is [open](https://github.com/TarteelAI/quranic-universal-library/issues/638) according to a search result; not read directly |

## Transliteration

The transliteration on the corpus website is not in the terms of the downloadable file that could be read. It could be produced from Tanzil's text by documented rules, but such rules must handle assimilation, silent letters and pauses, and someone qualified would have to review them. It is left out for now.

## Next steps

1. Ask the maintainers of the Quranic Arabic Corpus whether Ayah may use the file.
2. With their answer, download the file, keep it unchanged next to Tanzil's files, and compare all words with the displayed text before anything is built.
3. Build Word Explorer without meanings and transliteration: root, dictionary form, grammar, and all ayahs with the same root. Pickthall's translation of the whole ayah stays available.
4. Keep the data in its own files under its own licence, separate from the MIT-licensed code.
