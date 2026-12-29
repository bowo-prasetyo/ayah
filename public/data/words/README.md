# License of the files in this folder

**The MIT License of the Ayah project does not cover these files.** It covers Ayah's source code only.

The word information comes from the [Quranic Arabic Corpus](http://corpus.quran.com), version 0.4, copyright (C) 2011 Kais Dukes, under the GNU General Public License and the terms in the original file. **The original file names no version of the GNU GPL.** `LICENSE.txt` is the text of version 3, because the [website of the corpus](https://corpus.quran.com/license.jsp) shows that version. It is not a statement by Ayah that the authors chose version 3 only. If you copy or reuse these files:

- **Do not change the original file** in `source/`.
- **Keep the copyright notice**, which is also in `words.json`.
- **Name the Quranic Arabic Corpus as the source and link to it.**
- **Do not use the data commercially** without asking the authors, see their [FAQ](https://corpus.quran.com/faq.jsp).

This is a summary, not a license.

`words.json` is made from the original file by `scripts/generate-data/words.ts`. It has the same information in another format: every different analysis once, and for every word the number of its analysis. It does not contain the words themselves. `length` says how many characters of Tanzil's text (Uthmani, version 1.1) belong to a part of a word.
