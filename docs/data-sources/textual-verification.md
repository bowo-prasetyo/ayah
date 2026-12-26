# Verification of the Arabic text

Reproducing Tanzil's files exactly proves that Ayah has not changed them. It does not prove that the files are correct. For that, the Uthmani text is compared with a second source.

## Reference

| | |
|---|---|
| Provider | King Fahd Complex for the Printing of the Holy Quran |
| Text | Hafs 'an Asim in Uthmanic script, version 3.0 |
| Page | <https://qurancomplex.gov.sa/fonts/hafs> |
| SHA-256, as published by the Complex | `db6329e457b912e012160ec1eaa5cf15bd2116f47ea0f466a6c8951ea5f95c29` |

The archive contains a Word document with the complete text. It is not included in this repository, because its redistribution terms have not been established. The repository holds only digests and a list of differences, in `scripts/verify-reference/king-fahd-hafs-3.0.json`.

## Method

`npm test` compares the committed text with the recorded digests. To repeat the full comparison, download the archive and run:

```bash
npm run data:verify-reference -- path/to/hafs-3.0.zip
```

The two sources encode the same written text differently, so both are first converted to a canonical form that is used only for comparison. These are the only differences it ignores:

| Written sign | Tanzil | King Fahd Complex |
|---|---|---|
| Sukun | U+0652 | U+06E1 |
| Sign of a silent letter | U+06DF | U+0652 |
| Open tanwin | U+064B–U+064D | U+08F0–U+08F2 |
| Tanwin before a small meem | Tanwin and meem | Single vowel and meem |
| Yeh without dots | U+0649 | U+064A or U+0649 |
| Hamza before alif, after lam | Hamza and fatha before the alif | Alif with madda and hamza |
| Hamza below yeh or waw | U+0654 with kasra | U+0655 |
| Line above the words of a sajdah | Not encoded | U+06E4 |
| Tatweel, order of marks, space before the saktah sign | Varies | Varies |

Pause marks, rub-el-hizb signs and sajdah signs are left out of the canonical text. Pause marks are compared separately.

## Results for Tanzil 1.1

| Compared | Result |
|---|---|
| Surahs, ayahs in each surah, basmalahs | Identical |
| Letters, vowels and word boundaries | Identical in 6,231 of 6,236 ayahs |
| Page starts | 25 of 604 differ |
| Pause marks | 326 ayahs differ |

### Text differences

| Ayah | Difference | Status |
|---|---|---|
| 2:72 | The same hamza, as a combining mark in Tanzil and as a letter in the reference | Encoding |
| 11:41 | Different code points for the dot that marks imalah | Encoding |
| 12:11 | Different code points for the dot above the word that marks its special pronunciation | Encoding |
| 15:7 | لو ما is two words in Tanzil and one in the reference | Encoding |
| 17:7 | Tanzil writes a small waw with a madda before the hamza; the reference does not | **Needs review** |

A qualified reader should review 17:7. Until then, Ayah displays Tanzil's text unchanged.

### Page starts and pause marks

These differences do not affect the wording. They are consistent with the two sources following different printings of the Medina Mushaf, but neither source states its printing, so this has not been confirmed. One pattern is that Tanzil marks 68 places with the sign لا (U+06D9), which the reference does not use at all.

Until the project chooses an edition, page numbers must be presented as Tanzil's.

## Limits

- **The sources are related.** Tanzil was itself checked against the Medina Mushaf. The comparison can find transcription errors, but it is not evidence from a separate manuscript or reading tradition.
- **Simple Clean is not covered.** The search text uses modern spelling, so only its surah and ayah structure is checked.
- **The canonical form is a judgement.** The table above should be reviewed by someone qualified in Qur'anic orthography.
