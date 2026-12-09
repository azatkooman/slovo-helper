"""Build public/dict/ru.txt: one word per line, most common first.

Source words: OpenCorpora dictionary via pymorphy3 (CC BY-SA 3.0).
Ranking: hermitdave/FrequencyWords ru_50k.txt (CC BY-SA 4.0).

Follows the game's dictionary rules (help center article 59867): nouns,
infinitive verbs, adjectives and participles in base form, adverbs and
numerals. No plurals (except plural-only nouns), proper names,
abbreviations, slang, colloquial or archaic words.

Usage:
  pip install pymorphy3 pymorphy3-dicts-ru
  python scripts/build_dict.py path/to/ru_50k.txt public/dict/ru.txt
"""

import re
import sys

import pymorphy3

BANNED = {
    "Name", "Surn", "Patr", "Geox", "Orgn", "Trad", "Abbr", "Init",
    "Slng", "Arch", "Infr", "Erro", "Dist", "Litr", "Fixd",
    "Apro", "Ques", "Dmns", "Anph", "Prnt",
}
WORD_RE = re.compile(r"^[а-я]{2,15}$")


def allowed(tag) -> bool:
    if tag.grammemes & BANNED:
        return False
    pos = tag.POS
    if pos == "NOUN":
        if "nomn" not in tag:
            return False
        return "sing" in tag or "Pltm" in tag
    if pos in ("ADJF", "PRTF"):
        return "masc" in tag and "sing" in tag and "nomn" in tag
    return pos in ("INFN", "ADVB", "NUMR")


def main(freq_path: str, out_path: str) -> None:
    rank = {}
    with open(freq_path, encoding="utf-8") as f:
        for i, line in enumerate(f):
            w = line.split(" ")[0].strip().lower().replace("ё", "е")
            rank.setdefault(w, i)

    morph = pymorphy3.MorphAnalyzer()
    words = set()
    for word, tag, normal_form, _para, idx in morph.dictionary.iter_known_words():
        if idx != 0:
            continue
        w = word.lower().replace("ё", "е")
        if not WORD_RE.match(w):
            continue
        if allowed(tag):
            words.add(w)

    ordered = sorted(words, key=lambda w: (rank.get(w, 10**9), w))
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(ordered))
        f.write("\n")
    print(f"{len(ordered)} words, {sum(1 for w in ordered if w in rank)} ranked")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
