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

`npm test` compares the committed text, page starts, quarters of the hizbs and pause marks with the recorded digests. To repeat the full comparison, download the archive and run:

```bash
npm run data:verify-reference -- path/to/hafs-3.0.zip
```

The two sources use different conventions for writing the text in Unicode, so both are first converted to a canonical form that is used only for comparison. These general rules are the only differences it ignores. A new rule may be added only for a specific, documented reason.

| Written sign | Tanzil | King Fahd Complex |
|---|---|---|
| Sukun | U+0652 | U+06E1 |
| Sign of a silent letter | U+06DF | U+0652 |
| Open tanwin | U+064B–U+064D | U+08F0–U+08F2 |
| Tanwin before a small meem | Tanwin and meem | Single vowel and meem |
| Yeh at the end of a word, or before a final hamza | U+0649 | U+064A |
| Hamza before alif, after lam | Hamza and fatha before the alif | Alif with madda and hamza |
| Hamza below yeh or waw, only with kasra | U+0654 | U+0655 |
| Line above the words of a sajdah, only there | Not encoded | U+06E4 |
| Tatweel, order of marks | Varies | Varies |
| Space before the saktah sign | Yes | No |

Two of these rules are not about encoding. The line above the words of a sajdah is a sign that Tanzil's text does not contain, so Ayah does not show it. The space before the saktah sign is a difference in spacing, but not between two words.

Pause marks, rub-el-hizb signs and sajdah signs are left out of the canonical text. Pause marks and rub-el-hizb signs are compared separately.

## Results for Tanzil 1.1

| Compared | Result |
|---|---|
| Surahs, ayahs in each surah, basmalahs | Identical |
| Letters, vowels and word boundaries | 6,231 of 6,236 ayahs match under the general rules |
| Individually recorded differences | 5 ayahs: 3 in code points, 1 in word spacing, 1 in font rendering |
| Unresolved | None |
| Page starts | 25 of 604 differ |
| Quarters of a hizb | 199 of 240 have a sign to compare; 1 of these differs |
| Pause marks | 326 ayahs differ |

### Text differences

The five differences are of three kinds. These are separate properties of a text, and only the first is its encoding:

- **Code points:** different characters for the same sign.
- **Word spacing:** the same characters, but a space in only one source.
- **Font rendering:** signs that are characters in one source, and only drawn by the font in the other.

The status is recorded separately from the kind:

- **Explained:** judged not to change the wording. The tests accept exactly this difference in exactly this ayah. It is reported as a difference, not as a match.
- **Needs review:** possibly a difference in the wording. The words concerned are left out of the comparison, and the ayah is reported as unresolved. The rest of the ayah is still compared. No ayah has this status now.

**No qualified reader has confirmed any of these yet.** The statuses were assigned while developing the comparison. When someone qualified confirms one, their name is recorded in `reviewedBy`.

| Ayah | Difference | Kind | Status |
|---|---|---|---|
| 2:72 | The same hamza, as a combining mark in Tanzil and as a letter in the reference | Code points | Explained |
| 11:41 | Different characters for the sign that marks imalah: U+06EA in Tanzil, U+065C in the reference | Code points | Explained |
| 12:11 | Different characters for the sign above the word that marks its special pronunciation: U+06EB in Tanzil, U+06EC in the reference | Code points | Explained |
| 15:7 | لو ما has a space in Tanzil and none in the reference | Word spacing | Explained |
| 17:7 | Tanzil has characters for a small waw with a madda before the hamza. The reference text does not, but its font draws both ([comparison](#ayah-177)) | Font rendering | Explained |

Ayah displays Tanzil's text unchanged in all of them. Tests fail if the form in either source changes, or if the list of unresolved ayahs changes.

In 11:41 and 12:11 the sign also looks different. Unicode defines Tanzil's characters with an empty centre, and Scheherazade New draws a hollow diamond. The reference's characters are a dot and a sign with a filled centre, and the Complex's font draws a filled dot. That both forms mark the same pronunciation is a judgement that a qualified reader should confirm.

Until version 1.0.0, this document called all five "encoding" differences, counted them as matches, and said that word boundaries match in all ayahs. That was too broad: 15:7 differs in spacing, and the characters of the reference lack two signs in 17:7.

### Ayah 17:7

The difference is in one word, the 12th of the ayah: لِيَسُـۥٓـُٔوا۟.

![The word drawn four ways. Tanzil's text, the King Fahd Complex's text in its own font, and the Complex's page print all show a small waw with a madda between the seen and the hamza. Only the Complex's characters drawn with another font lack it.](ayah-17-7.png)

| Sign, in reading order | Tanzil's text | King Fahd Complex's text | Complex's text in its own font | Complex's page print |
|---|---|---|---|---|
| Seen with damma | Yes | Yes | Yes | Yes |
| **Small waw** (U+06E5) | **Yes** | **No** | **Yes** | **Yes** |
| **Madda** (U+0653) | **Yes** | **No** | **Yes** | **Yes** |
| Hamza with damma | Yes | Yes | Yes | Yes |
| Waw, silent alif | Yes | Yes | Yes | Yes |

What was found:

- **The printed word is the same.** The Complex's font has a rule for exactly this word. It replaces the letters لِيَسُـُٔو with one drawing (glyph `gly030`) that contains the small waw and the madda. They are visible on the page, but missing when only characters are compared or copied.
- **Only the position differs.** The Complex places the small waw above the line that joins the letters. Tanzil's text, drawn in Amiri Quran (as in the picture) or in Scheherazade New, places it on the line. This is a difference in the style of writing.
- **Ayah shows Tanzil's text, with both signs.** Nothing is missing for readers.

So no difference between the printed forms was found. An earlier version of this document said that the reference does not write the small waw. That is true only of its characters.

To check this in a printed Mushaf from Medina, look at page 282, line 14: a small waw with a madda above it stands between the seen and the hamza. Mushafs printed elsewhere can show the long vowel with other signs.

Because of this evidence, the difference no longer has the status "needs review". Its kind is font rendering. As with the other four, no qualified reader has confirmed it yet, so `reviewedBy` is empty.

Sources of the picture: rows 1 and 4 use Amiri Quran, the font of Ayah until version 1.0.1. Row 2 uses the font in the archive named above. Row 3 uses the Complex's page font QCF4, as packaged in [`quran-qcf4`](https://www.npmjs.com/package/quran-qcf4), which describes it as based on the Medina Mushaf of 1441 AH. The Complex's fonts are not part of this repository.

### Page starts and pause marks

These differences do not affect the wording. They are consistent with the two sources following different printings of the Medina Mushaf, but neither source states its printing, so this has not been confirmed. One pattern is that Tanzil marks 68 places with the sign لا (U+06D9), which the reference does not use at all. The marks of both sources are recorded for each of the 326 ayahs.

The page numbers in Ayah follow the reference, not Tanzil. `pages.json` is Tanzil's list with the 25 recorded differences applied, and a test compares it with the reference's digest. Two page starts were also read in a printed Mushaf: 15:1 on page 262, which both sources share, and 80:41 on page 586, which only the reference has. The other page starts have not been compared with a printed copy.

### Juz and hizb

A juz has two hizb, and a hizb has four quarters, so there are 240 quarters. Tanzil lists them in a table. The reference has no table, but its text has the sign ۞ (U+06DE) where a quarter begins, and so does Tanzil's text. Both have it at the same 199 ayahs.

- **198 quarters** begin in Tanzil's table where both texts have the sign.
- **1 quarter differs:** the second of hizb 27 begins at 15:50 in the table, but both texts have the sign at 15:49. The table is probably wrong, because it disagrees with Tanzil's own text. Ayah uses 15:49.
- **41 quarters** begin with a new surah, where neither text writes the sign. The comparison cannot confirm them. They include the starts of 9 juz and 16 hizb.

`divisions.json` is Tanzil's list with this one change. The difference affects no start of a juz or hizb. The list has not been compared with a printed copy.

### How Ayah draws the text

The characters are Tanzil's in every ayah, but a font can place marks too close together. Until version 1.0.1, Ayah used Amiri Quran, which drew several marks on top of each other in 2:72 and 12:11, among others. Since version 1.0.2 it uses Scheherazade New, which draws both words clearly.

The overlap of neighbouring signs was measured in all 6,236 ayahs, with HarfBuzz, the library that places the signs in Chromium and Firefox:

| Ayahs in which a sign covers part of another | Amiri Quran | Scheherazade New, as set in Ayah |
|---|---|---|
| Clearly (more than 5% of the smaller sign) | 1,688 | 11 |
| Heavily (more than 20%) | 744 | 1 |

What remains:

- **34:23:** in فُزِّعَ, the kasra touches the tail of the ayn. This is the one heavy case.
- **3:146, 17:7, 17:83, 28:4, 30:10, 41:44, 41:51, 42:11, 48:6 and 53:31:** two signs overlap slightly.
- **17:7:** the small waw, the madda and the hamza of لِيَسُـۥٓـُٔوا۟ are more crowded than in Amiri Quran.

The measurement is about overlap only. It does not show that every mark is at its correct place, which a qualified reader should confirm. Safari places signs with its own software. Six difficult words were looked at in Safari 27.2 on a Mac, and their marks were apart.

## Limits

- **The sources are related.** Tanzil was itself checked against the Medina Mushaf. The comparison can find transcription errors, but it is not evidence from a separate manuscript or reading tradition.
- **Simple Clean is not covered.** The search text uses modern spelling, so only its surah and ayah structure is checked.
- **The canonical form is a judgement.** The table above should be reviewed by someone qualified in Qur'anic orthography.
