#!/usr/bin/env python3
"""Extract the specified editions. Page references use 1-based PDF page numbers."""

import argparse
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timezone
import json
import os
from functools import lru_cache
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

import pymupdf


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = Path("/Users/alaric.yang/Desktop/111/倪师")
REN = "倪海厦人间道.pdf"
TIAN = "倪海厦天机道.pdf"
DI = "倪海厦地脉道.pdf"
NOTES = "文稿/天纪天机道听课笔记，精彩绝伦.doc"
SHANG = "文稿/倪海厦人纪系列之伤寒论.pdf"
JIN = "文稿/倪海厦人纪系列之金匮要略.pdf"
HERBS = "文稿/倪海厦人纪系列之神农本草经.pdf"
NEI = "文稿/倪海厦人纪系列之黄帝内经.pdf"
CASES = "文稿/倪海厦先生医案.pdf"
GEN = "文稿/倪海厦传统中医跟诊过程.doc"
DIARY = "文稿/倪海厦地纪日记0-7.doc"

STEMS = "甲乙丙丁戊己庚辛壬癸"
BRANCHES = "子丑寅卯辰巳午未申酉戌亥"
NUMERALS = "零〇○一二三四五六七八九十百"
GANZHI = rf"[{STEMS}已][{BRANCHES}戍已末]"
HEX = "[䷀-䷿]"
YAO = r"(初[九六]|[九六][二三四五]|上[九六]|用[九六])\s*[：:、.]"
RELATIVES = ("父母", "兄弟", "子孙", "妻财", "官鬼")
ELEMENTS = dict(zip("木火土金水", ("wood", "fire", "earth", "metal", "water")))
TRIGRAMS = dict(zip("乾兑离震巽坎艮坤", ("qian", "dui", "li", "zhen", "xun", "kan", "gen", "kun")))
NATURES = dict(zip("乾兑离震巽坎艮坤", "天泽火雷风水山地"))
DIRECTIONS = ("南", "西南", "西", "西北", "北", "东北", "东", "东南")
SIMPLIFY = str.maketrans("爲為澤風離兌訟師謙隨蠱臨觀賁剝復無无頤過恆晉損漸歸豐渙節濟遯", "为为泽风离兑讼师谦随蛊临观贲剥复无无颐过恒晋损渐归丰涣节济遁")
TRIGRAM_ELEMENTS = dict(zip("乾兑离震巽坎艮坤", "金金火木木水土土"))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def normalize_ganzhi(value):
    return value[0].replace("已", "己") + value[1].translate(str.maketrans("戍已末", "戌巳未"))


def ref(file, start=None, end=None, section=None):
    result = {"file": file}
    if start is not None:
        result["pages"] = str(start) if end is None or end == start else f"{start}-{end}"
    if section:
        result["section"] = section
    return result


@dataclass(frozen=True)
class Glyph:
    text: str
    x: float
    y: float
    right: float
    color: int
    font: str
    order: int


@dataclass(frozen=True)
class Line:
    text: str
    page: int
    x: float
    y: float
    color: int
    font: str


# Circulating editions have different running heads, folios and marginal text.
# Boundaries are PDF baselines, in points. The SH left margin carries a vertical motto.
WINDOWS = {
    REN: (78, 753), TIAN: (50, 796), DI: (70, 693),
    SHANG: (72, 760), JIN: (83, 739), HERBS: (64, 771),
    NEI: (67, 774), CASES: (62, 779),
}


def read_glyphs(page, file):
    top, bottom = WINDOWS[file]
    seen = set()
    glyphs = []
    flags = pymupdf.TEXTFLAGS_RAWDICT & ~pymupdf.TEXT_PRESERVE_IMAGES
    for block in page.get_text("rawdict", flags=flags)["blocks"]:
        for line in block.get("lines", []):
            for span in line["spans"]:
                for char in span["chars"]:
                    value = char["c"]
                    if value == "\0" and file == NEI:
                        # 《黄帝内经》原 PDF 中有 7 处渲染为缺字方框的字形无 ToUnicode 映射，
                        # rawdict 吐出 \0，按原书视觉呈现保留为 □，不静默丢字也不擅自猜补。
                        value = "□"
                    elif value.isspace() or value in ("\0", "\u00ad", "\ufeff"):
                        continue
                    x, y = char["origin"]
                    if not top <= y <= bottom or (file == SHANG and x < 82):
                        continue
                    # Check neighbouring point buckets to catch synthetic bold
                    # offsets without folding adjacent copies of a real character.
                    bx, by = round(x), round(y)
                    if any(
                        (value, bx + dx, by + dy) in seen
                        for dx in (-1, 0, 1) for dy in (-1, 0, 1)
                    ):
                        continue
                    seen.add((value, bx, by))
                    glyphs.append(Glyph(value, x, y, char["bbox"][2], span["color"], span["font"], len(glyphs)))
    return glyphs


def visual_rows(glyphs):
    rows = []
    for glyph in sorted(glyphs, key=lambda char: (char.y, char.x)):
        if not rows or glyph.y - rows[-1][0].y > 2.25:
            rows.append([])
        rows[-1].append(glyph)
    return [sorted(row, key=lambda char: char.x) for row in rows]


def glyph_text(glyphs, preserve_spaces=True):
    pieces = []
    previous = None
    for glyph in glyphs:
        if previous and preserve_spaces:
            gap = glyph.x - previous.right
            if gap > 8 or (gap > 0.8 and glyph.text.isalnum() and previous.text.isalnum()
                           and glyph.text.isascii() and previous.text.isascii()):
                pieces.append(" ")
        pieces.append(glyph.text)
        previous = glyph
    return "".join(pieces)


def read_lines(glyphs, number, file):
    if file == CASES:
        # The gutter lies between the left column's hanging punctuation and x=308.
        rows = visual_rows(g for g in glyphs if g.x < 302) + visual_rows(g for g in glyphs if g.x >= 302)
    else:
        rows = visual_rows(glyphs)
    if file == REN:
        # Interleaved left/right text exists within individual vertical bands.
        # Separating across the gutter and following the authoring order keeps
        # each half's quotation and its annotation together.
        right = 336 if number % 2 else 283
        bands = []
        for row in rows:
            cut = next((i for i, g in enumerate(row[1:], 1)
                        if right - 1 <= g.x <= right + 45 and g.x - row[i - 1].right > 8), None)
            if cut is None:
                bands.append(row)
            else:
                bands.extend((row[:cut], row[cut:]))
        rows = sorted(bands, key=lambda row: sorted(g.order for g in row)[len(row) // 2])
    result = []
    for row in rows:
        colours = Counter(g.color for g in row)
        fonts = Counter(g.font for g in row if not g.text.isascii())
        result.append(Line(glyph_text(row), number, row[0].x, min(g.y for g in row),
                           colours.most_common(1)[0][0], fonts.most_common(1)[0][0] if fonts else ""))
    return result


class Pdf:
    def __init__(self, directory, file, count):
        self.file = file
        self.document = pymupdf.open(directory / file)
        require(len(self.document) == count, f"{file}: expected {count} pages")
        self.pages = [[]]
        self.glyphs = {}
        for index, page in enumerate(self.document, 1):
            glyphs = read_glyphs(page, file)
            self.pages.append(read_lines(glyphs, index, file))
            if file == TIAN and 68 <= index <= 71:
                self.glyphs[index] = glyphs

    def lines(self, start=1, end=None):
        return [line for page in self.pages[start:end + 1 if end else None] for line in page]

    def text(self, start=1, end=None):
        return text(self.lines(start, end))

    def outline(self):
        return self.document.get_toc(simple=False)


def text(lines, sep="\n"):
    return sep.join(line.text for line in lines)


def compact(value):
    return re.sub(r"\s+", "", value)


def find_line(lines, pattern):
    return next(i for i, line in enumerate(lines) if re.search(pattern, compact(line.text)))


def bookmark_index(lines, title, y):
    needle = compact(title)
    candidates = [i for i, line in enumerate(lines) if compact(line.text).startswith(needle)]
    if not candidates:
        candidates = [i for i, line in enumerate(lines) if compact(line.text)[:12] == needle[:12]]
    if not candidates:
        return min(range(len(lines)), key=lambda i: abs(lines[i].y - y))
    return min(candidates, key=lambda i: abs(lines[i].y - y))


def indexed_bookmarks(pdf):
    offsets = [0]
    for page in pdf.pages[1:]:
        offsets.append(offsets[-1] + len(page))
    for level, title, page, target in pdf.outline():
        if page < 1:
            continue
        yield level, title.strip(), page, offsets[page - 1] + bookmark_index(
            pdf.pages[page], title, target["to"].y + 13,
        )


def read_doc(directory, file):
    value = subprocess.check_output(["textutil", "-convert", "txt", "-stdout", str(directory / file)])
    return value.decode("utf-8-sig").replace("\u00a0", " ").strip()


def unique(values):
    return list(dict.fromkeys(values))


def positions(lines, pattern):
    return [i for i, line in enumerate(lines) if re.search(pattern, compact(line.text))]


def blocks_at(lines, starts):
    return [lines[start:end] for start, end in zip(starts, [*starts[1:], len(lines)], strict=True)]


MEDICAL_VARIANTS = str.maketrans(
    "湯黃芪歸瀉朮棗當參訶薑術茯苓氣藥烏細實蓮連梔貝麥門膠龍蠣豬澤吳歷藶葶蔞乾蔥雞陳補陽陰調溫經潤腸腎葦莖獨蒼藍頭蓽蘆續斷銀翹齒膽濕熱風諸飲圓劑敗醬薈薊藠蘄蕘蘺藭藾樸蘗",
    "汤黄耆归泻术枣当参诃姜术茯苓气药乌细实莲连栀贝麦门胶龙蛎猪泽吴历苈葶蒌干葱鸡陈补阳阴调温经润肠肾苇茎独苍蓝头荜芦续断银翘齿胆湿热风诸饮圆剂败酱荟蓟藠蕲荛蓠芎藾朴蘗",
)
SYMPTOMS = (
    "舌癌", "乳癌", "肝癌", "肺癌", "胃癌", "腦瘤", "肝硬化", "糖尿病", "高血壓", "中風",
    "頭痛", "頭暈", "失眠", "便秘", "下利", "腹瀉", "腹水", "腹痛", "喘", "咳嗽", "發熱",
    "心悸", "眩暈", "水腫", "疼痛", "盜汗", "焦慮", "嘔吐", "貧血", "胃痛", "過敏",
    "头痛", "头晕", "腹泻", "中风", "脑瘤", "水肿", "贫血", "发热", "咳喘", "子宮肌瘤",
)
NEGATION_BEFORE = re.compile(
    r"(?:没有|沒有|无|無|不是|並非|并非|不会|不會|未见|未見|排除|绝无|絕無|从不|從不|不再|不曾|并不|並不|并无|並無)[^，。；！？、\n]{0,2}$"
)


def symptoms(content):
    found = []
    for tag in SYMPTOMS:
        matches = list(re.finditer(re.escape(tag), content))
        if not matches:
            continue
        if any(not NEGATION_BEFORE.search(content[max(0, m.start() - 6):m.start()]) for m in matches):
            found.append(tag)
    return found


@lru_cache
def formula_pattern(names):
    canonical = {name.translate(MEDICAL_VARIANTS) for name in names}
    # Prefer the longest attested name at each position.
    return re.compile("|".join(map(re.escape, sorted(canonical, key=lambda name: (-len(name), name)))))


def formulas_in(content, names):
    if not names:
        return []
    joined = compact(content)
    normalized = joined.translate(MEDICAL_VARIANTS)
    return unique(joined[m.start():m.end()] for m in formula_pattern(tuple(names)).finditer(normalized))


def parse_cn_clause_num(label):
    s = label.split("、", 1)[0].strip().translate(str.maketrans("〇○Oo零", "00000"))
    digits = {"0": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}
    if "十" in s:
        if s == "十":
            return 10
        parts = s.split("十", 1)
        if (parts[0] and parts[0] not in digits) or (parts[1] and parts[1] not in digits):
            return None
        return (digits[parts[0]] if parts[0] else 1) * 10 + (digits[parts[1]] if parts[1] else 0)
    value = 0
    for ch in s:
        if ch not in digits:
            return None
        value = value * 10 + digits[ch]
    return value


def shanghan(pdf):
    lines = pdf.lines()
    bookmarks = list(indexed_bookmarks(pdf))
    sections = []
    starts = []
    # 兼容原书双号并条（如“四二、三：”“三四八、九、「伤寒」：”），防止第二位编号泄漏到原文开头
    number_pattern = re.compile(rf"^([{NUMERALS}Oo]+(?:、[{NUMERALS}]+)?)(?:[：:、.．；。]|(?=[「『“]))")
    formula_names = []
    for level, title, page, at in bookmarks:
        if level == 1 and title.startswith("辨"):
            sections.append((title, at))
            starts.append((at, None, title))
        elif level == 2 and sections and (number := number_pattern.match(title)):
            starts.append((at, number[1], title))
        elif level == 2 and sections and title.endswith(("汤方", "散方", "丸方")):
            formula_names.append(title.removesuffix("方"))
        elif level == 3 and sections:
            formula_names.extend(re.findall(r"([\u3400-\u9fff]{1,22}[汤丸散膏饮丹])[方法]?(?:[：:（(、\s]|$)", title))
    end = next(at for level, title, _, at in bookmarks if level == 1 and title == "伤寒论方剂索引")
    require(len({at for at, *_ in starts}) == len(starts), "伤寒论：条文书签重叠")
    starts.sort()
    # 补检原 PDF 漏建二级书签但正文印有独立编号的条文（如“十”“五四”“二五四”三处以正文宋体排印的条文）
    unbookmarked_re = re.compile(rf"^([{NUMERALS}Oo]+)[：:]")
    extra_starts = []
    clause_starts = [(i, item) for i, item in enumerate(starts) if item[1] is not None]
    for pos_idx, (starts_idx, (at, num_str, _)) in enumerate(clause_starts):
        cur_num = parse_cn_clause_num(num_str)
        next_at = starts[starts_idx + 1][0] if starts_idx + 1 < len(starts) else end
        next_num = parse_cn_clause_num(clause_starts[pos_idx + 1][1][1]) if pos_idx + 1 < len(clause_starts) else None
        if cur_num is None or next_num is None or next_num - cur_num <= 1:
            continue
        for line_idx in range(at + 1, next_at):
            raw = compact(lines[line_idx].text)
            match = unbookmarked_re.match(raw)
            if not match:
                continue
            cand_num = parse_cn_clause_num(match[1])
            if cand_num is not None and cur_num < cand_num < next_num:
                # 取该条文完整原文行作标题
                orig_end = next((j for j in range(line_idx + 1, next_at) if lines[j].x >= 105), next_at)
                title_text = text(lines[line_idx:orig_end], "")
                extra_starts.append((line_idx, match[1], title_text))
                cur_num = cand_num
    starts.extend(extra_starts)
    starts.sort()
    current = ""
    preambles = {}
    clauses = []
    for (at, number, title), stop in zip(starts, [p[0] for p in starts[1:]] + [end], strict=True):
        block = lines[at:stop]
        if number is None:
            current = title
            preambles[current] = text(block[1:])
            continue
        # Clause text is typeset in SimHei; commentary switches to SimSun.
        # For the 3 unbookmarked clauses typeset in SimSun, commentary begins at the first indented line.
        if block[0].font == "SimSun":
            original_end = next((i for i, line in enumerate(block[1:], 1) if line.x >= 105), len(block))
        else:
            original_end = next((i for i, line in enumerate(block[1:], 1) if line.font != block[0].font), len(block))
        original = number_pattern.sub("", text(block[:original_end], ""), count=1)
        commentary = text(block[original_end:])
        named = re.findall(r"[「『“]([\u3400-\u9fff]{1,22}[汤丸散膏饮丹])(?:方)?[」』”]", original)
        clauses.append({
            "id": f"shanghan-{len(clauses) + 1:03}", "section": current, "clauseNumber": number,
            "title": title, "original": original, "commentary": commentary,
            "formulas": unique(named + formulas_in(original + commentary, formula_names)), "page": block[0].page,
        })
    for clause in clauses:
        if intro := preambles.pop(clause["section"], ""):
            clause["commentary"] = intro + "\n\n" + clause["commentary"]
    return {"source": ref(SHANG, 1, len(pdf.document)), "preface": pdf.text(4, 6) + "\n\n" + pdf.text(8, 8),
            "sections": [title for title, _ in sections], "clauses": clauses}, unique(formula_names + [
                name for clause in clauses for name in clause["formulas"]
            ])


def jingui(pdf):
    toc = defaultdict(list)
    chapter_pattern = r"^(续伤寒篇|[^。，：；]{3,42}第[一二三四五六七八九十]+)$"
    for line in pdf.lines(2, 7):
        match = re.fullmatch(r"(.+?)\.{4,}(\d+)", compact(line.text))
        if match:
            toc[int(match[2]) + 9].append(match[1])
    lines = pdf.lines(10)
    starts = positions(lines, chapter_pattern)
    require(len(starts) == 24, f"金匮：实际找到 {len(starts)} 篇（含续伤寒篇）")
    for start in starts:
        title = compact(lines[start].text)
        require(title in toc[lines[start].page], f"金匮：目录和正文不一致 {lines[start]}")
    chapters = []
    formula_names = []
    for chunk in blocks_at(lines, starts):
        first = chunk[0]
        body = chunk[1:]
        printed_formulas = unique(
            name for p in range(first.page, chunk[-1].page + 1)
            for name in toc[p] if not re.fullmatch(chapter_pattern, name)
        )
        lookup = {compact(name): name for name in printed_formulas}
        entries = []
        starts = [0]
        for i, line in enumerate(body[1:], 1):
            prev = body[i - 1]
            heading = compact(line.text)
            # Standalone formula headings and the display type used for classical
            # text delimit entries. Paragraph indentation alone is not a heading.
            gap = line.page == prev.page and line.y - prev.y > 28
            if heading in lookup or (gap and line.font != prev.font and line.x < 145):
                starts.append(i)
        for part in blocks_at(body, starts):
            line = part[0]
            entries.append({"id": f"jingui-{len(chapters) + 1:02}-{len(entries) + 1:03}",
                            "heading": line.text, "content": text(part), "page": line.page})
        printed_formulas = [name for name in printed_formulas if name in compact(text(body))]
        for name in printed_formulas:
            label = re.sub(r"^《[^》]+》", "", name)
            formula_names.append(label.removesuffix("方") if len(label) > 1 else label)
        chapters.append({
            "id": f"jingui-{len(chapters) + 1:02}", "title": first.text, "pageStart": first.page,
            "pageEnd": chunk[-1].page, "formulas": printed_formulas, "entries": entries,
        })
    return {"source": ref(JIN, 1, len(pdf.document)), "preface": pdf.text(8, 9), "chapters": chapters}, unique(formula_names)


def shennong(pdf):
    lines = pdf.lines()
    numbered = re.compile(rf"^([{NUMERALS}]+|二四丸)、(.+)")
    original_marker = r"^【(?:本[经草绖])?原文】"
    grade_intros = []
    starts = []
    grade = None
    for level, title, page, at in indexed_bookmarks(pdf):
        if title in ("壹、上经", "贰、中经", "叁、下经"):
            grade = title[-2:]
            starts.append((at, grade, None))
        elif level == 3 and grade and (match := numbered.match(title)):
            starts.append((at, grade, match))
        elif level == 2 and page >= 135 and (match := numbered.match(title)):
            starts.append((at, "增补", match))
    require(len({at for at, *_ in starts}) == len(starts), "神农本草经：药目书签重叠")
    starts.sort(key=lambda item: item[0])
    herbs = []
    end = next(i for i, line in enumerate(lines) if line.page == 145)
    for (at, grade, match), stop in zip(starts, [p[0] for p in starts[1:]] + [end], strict=True):
        block = lines[at:stop]
        if match is None:
            grade_intros.append(text(block))
            continue
        heading = numbered.match(compact(block[0].text))
        require(heading is not None, f"神农本草经：书签未落在药名 {match[0]} / {block[0]}")
        body = block[1:]
        original_start = next((i for i, line in enumerate(body) if re.match(original_marker, line.text)), None)
        original = ""
        if heading[1] == "五十" and heading[2].startswith("赤芝"):
            # This combined entry prints the six classical excerpts directly.
            original_end = next((i for i, line in enumerate(body) if line.text.startswith("【")), len(body))
            original = text(body[:original_end])
            body = body[original_end:]
        elif original_start is not None:
            original_end = next((i for i, line in enumerate(body[original_start + 1:], original_start + 1)
                                 if line.text.startswith(("【", "按：", "按:")) or line.x > 100), len(body))
            original = text(body[original_start:original_end])
            body = body[:original_start] + body[original_end:]
        commentary = text(body)
        explicit = re.search(r"【性味】([^【\n]+)", commentary)
        source_parts = [explicit[1]] if explicit else []
        source_parts.extend(re.split(r"[。；]|(?=[主治])", compact(original)))
        taste, nature = [], ""
        for part in source_parts:
            phrase = re.split(r"[。；]|主治|入[肝心脾肺肾]", part, maxsplit=1)[0]
            if explicit and part == explicit[1] or "味" in phrase:
                flavor = phrase.split("味", 1)[-1].split("，无毒", 1)[0]
                taste = unique(taste + re.findall(r"[酸苦甘辛咸淡涩]", flavor))
            if "味" in phrase or len(phrase) < 14:
                thermal = re.search(r"(?:微|大|小)?[寒热温凉平]", phrase)
                nature = nature or (thermal[0] if thermal else "")
            if taste and nature and not heading[2].startswith("赤芝"):
                break
        herbs.append({"id": f"shennong-{len(herbs) + 1:03}", "indexLabel": heading[1], "name": heading[2],
                      "grade": grade, "taste": taste, "nature": nature, "originalText": original,
                      "commentary": commentary, "page": block[0].page})
    return {"source": ref(HERBS, 1, len(pdf.document)), "preface": pdf.text(4, 5) + "\n\n" + pdf.text(16, 16),
            "generalTheory": "\n\n".join([pdf.text(17, 18), *grade_intros]), "herbs": herbs}


def neijing(pdf):
    chapters = []
    paragraphs = []
    previous = None
    for line in pdf.lines(2):
        require(line.color in (0x9A3300, 0x4F82BC, 0), f"黄帝内经：未知文字颜色 {line}")
        kind = {0x9A3300: "heading", 0x4F82BC: "original", 0: "commentary"}[line.color]
        if kind == "heading" and not re.fullmatch(r"[Pp][\dPp-]+", compact(line.text)):
            index = len(chapters) + 1
            paragraphs = []
            chapters.append({"id": f"neijing-{index:02}", "index": index, "title": line.text,
                             "pageStart": line.page, "pageEnd": line.page, "paragraphs": paragraphs})
        require(chapters, f"黄帝内经：正文早于首篇 {line}")
        chapters[-1]["pageEnd"] = line.page
        continuation = (previous and kind != "heading" and paragraphs and paragraphs[-1]["kind"] == kind
                        and previous.page == line.page and line.y - previous.y < 30 and line.x < 115)
        if continuation:
            paragraphs[-1]["text"] += line.text
        else:
            paragraphs.append({"kind": kind, "text": line.text, "page": line.page})
        previous = line
    return {"source": ref(NEI, 2, len(pdf.document)), "chapters": chapters}


def clinical(pdf, gen, diary, formula_names):
    numbered_date = re.compile(r"^(\d{1,2})/(\d{1,2})/(20\d\d|19\d\d)(?!\d)")
    paren_date = re.compile(r"[（(]\s*(\d{1,2}/\d{1,2}/(?:20\d\d|19\d\d))[。.]?\s*[）)]")
    standalone_syndrome = re.compile(r"^[\u3400-\u9fff]{3,16}(?:湯|丸|散|飲)症$")
    lines = pdf.lines(2)
    starts = []
    weather = re.compile(r"^[，,。:： ]*(?:(?:晴|陰雨|陰|阴|風雨|雨|寒冷|稍涼|[週周][一二三四五六日天])[，,。:： ]*)+")
    for i, line in enumerate(lines):
        match = numbered_date.match(line.text)
        if match and min(abs(line.x - left) for left in (57, 81, 308, 332)) <= 3:
            tail = line.text[match.end():]
            if not tail or weather.match(tail):
                year, month, day = int(match[3]), int(match[1]), int(match[2])
                try:
                    date(year, month, day)
                except ValueError:
                    # A printed dateline with an invalid day is still a source boundary.
                    print(f"医案 p.{line.page} 原书日期无法校验 {match[0]}")
                starts.append(i)
            continue
        # 末段（p.88–93）存在独立标题行（如 p.90 无日期头的“麻黃附子細辛湯症”及 p.92 括号带日期的“你只能活兩次（09/20/2006。）”）
        if line.page >= 88 and min(abs(line.x - left) for left in (81, 332)) <= 3:
            if paren_date.search(line.text) and len(line.text) <= 24:
                starts.append(i)
            elif standalone_syndrome.match(compact(line.text)) and (not starts or starts[-1] != i - 1):
                starts.append(i)
    cases = []
    for chunk in blocks_at(lines, starts):
        line = chunk[0]
        match = numbered_date.match(line.text)
        if match:
            case_date = match[0]
            tail = weather.sub("", line.text[match.end():]).strip("，,。:： ")
            intro = [tail] if tail else [l.text for l in chunk[1:5]]
            title = re.split(r"[。！？!?]", "".join(intro).strip("，,。:： "), maxsplit=1)[0]
            if not tail and len(chunk) > 1 and len(chunk[1].text) < 18 and not re.search(r"[，。；：]", chunk[1].text):
                title = chunk[1].text
        elif pmatch := paren_date.search(line.text):
            case_date = pmatch[1]
            title = paren_date.sub("", line.text).strip("，,。:： ")
        else:
            case_date = "未注明日期"
            title = line.text.strip()
        content = text(chunk, "\n")
        joined = text(chunk, "")
        cases.append({"id": f"yian-{len(cases) + 1:03}", "date": case_date, "title": title,
                      "tags": symptoms(joined), "formulas": formulas_in(joined, formula_names),
                      "content": content, "page": line.page})
    sections = []
    paragraphs = [line.strip() for line in gen.splitlines() if line.strip()]
    heading = re.compile(rf"^(?:[{NUMERALS}]+、|跟诊心得$)")
    starts = [0] + [i for i, line in enumerate(paragraphs) if heading.match(line)]
    essay_num = 1
    for start, end in zip(starts, starts[1:] + [len(paragraphs)], strict=True):
        content = "\n".join(paragraphs[start:end])
        raw_title = paragraphs[start]
        if raw_title == "跟诊心得":
            essay_num += 1
            # 附摘录的倪师评语日期（若存在）或首句前 12 字便于目录区分，100% 源自原文
            date_match = re.search(r"倪海厦\s*谨记(?:于[^0-9\n]{1,4})?\s*(\d{2,4}/\d{2}/\d{2,4})", content)
            suffix = f" · {date_match[1]}" if date_match else ""
            sec_title = f"跟诊心得（{essay_num}）{suffix}"
        else:
            sec_title = raw_title
        sections.append({"id": f"genzhen-{len(sections) + 1:02}", "title": sec_title,
                         "tags": symptoms(content), "content": content})
    headings = list(re.finditer(r"^倪海厦地纪日记 +(前言|[1-7])(?: +([^\n]+))?$", diary, re.M))
    entries = []
    for i, match in enumerate(headings):
        end = headings[i + 1].start() if i + 1 < len(headings) else len(diary)
        if i:
            require(int(match[1]) == i, "地纪日记：篇次不连续")
        entries.append({"id": f"diji-{i}", "index": i, "title": match[0].strip(),
                        "location": match[2].removesuffix("之旅").strip() if match[2] else "",
                        "content": diary[match.end():end].strip()})
    return {"yian": {"source": ref(CASES, 2, len(pdf.document)), "cases": cases},
            "genzhen": {"source": ref(GEN, section="跟诊心得"), "sections": sections, "fullText": gen},
            "dijiDiary": {"source": ref(DIARY, section="前言及日记 1–7"), "entries": entries}}


def bagua(pdf, notes):
    lines = pdf.lines(13, 14)
    starts = positions(lines, r"^[乾坤兑离震巽坎艮]卦[☰-☷][：:]")
    end = find_line(lines, "^以上所论之八卦")
    xingwu = {line[0].text[0]: text(line, "") for line in blocks_at(lines[:end], starts)}
    require(set(xingwu) == set(TRIGRAMS), "天机道：八卦之性悟未提取齐全")
    najia = {}
    for line in pdf.lines(61, 61):
        value = compact(line.text)
        if re.match(rf"^[{''.join(TRIGRAMS)}]{GANZHI}", value):
            cells = [normalize_ganzhi(i) for i in re.findall(GANZHI, value)]
            require(len(cells) == 6, f"天机道 p.61 纳甲行：{line.text}")
            najia[value[0]] = {"lower": cells[3:][::-1], "upper": cells[:3][::-1]}
    family = {m[1]: (m[3], m[0]) for m in re.finditer(r"^([乾坤兑离震巽坎艮])、(.)、(.+)$", notes, re.M)}
    result = []
    for i, (name, key) in enumerate(TRIGRAMS.items()):
        symbol = chr(0x2630 + i)
        mnemonic = re.search(rf"([乾坤兑离震巽坎艮][^，；。\n ]{{2}}){symbol}", text(lines))[1]
        earlier = "乾巽坎艮坤震离兑".index(name)
        later = "离坤兑乾坎艮震巽".index(name)
        lines_down = [int(bool((7 - i) & bit)) for bit in (4, 2, 1)]
        element = TRIGRAM_ELEMENTS[name]
        result.append({
            "key": key, "name": name, "symbol": symbol, "nature": NATURES[name], "mnemonic": mnemonic,
            "lines": lines_down, "wuxing": ELEMENTS[element], "wuxingLabel": element,
            "yinyang": "阳" if name in "乾震坎艮" else "阴",
            "xiantian": {"number": i + 1, "direction": DIRECTIONS[earlier], "angleDeg": earlier * 45,
                         "note": "四正卦" if name in "乾坤坎离" else "四隅卦"},
            "houtian": {"luoshuNumber": dict(zip("坎坤震巽乾兑艮离", (1, 2, 3, 4, 6, 7, 8, 9)))[name],
                        "direction": DIRECTIONS[later], "angleDeg": later * 45,
                        "familyRole": family[name][0], "familyDetail": family[name][1]},
            "najia": najia[name], "xingwuText": xingwu[name],
            "source": {"file": TIAN, "pages": "13-14, 61", "section": "八卦之性悟；爻纳干支求法"},
        })
    return result


PALACE_GROUPS = ("八纯卦", "一世卦", "二世卦", "三世卦", "四世卦", "五世卦", "游魂卦", "归魂卦")
# 六十四卦的宫归属由六爻阴阳与八宫变爻顺序导出。
PALACE_FLIPS = ((), (0,), (0, 1), (0, 1, 2), (0, 1, 2, 3), (0, 1, 2, 3, 4), (0, 1, 2, 4), (4,))


def shi_ying(pdf, trigrams):
    by_nature = {item["nature"]: item for item in trigrams}
    by_name = {item["name"]: item for item in trigrams}
    groups = {}
    for line in pdf.lines(62, 62):
        if match := re.match(r"^([^：]+)：([^。]+)。$", compact(line.text)):
            if match[1] in PALACE_GROUPS:
                for name in match[2].split("、"):
                    groups[name.translate(SIMPLIFY)] = PALACE_GROUPS.index(match[1])
    require(len(groups) == 64, "天机道：p.62 世应分类缺项")
    result = []
    differences = []
    for page, glyphs in pdf.glyphs.items():
        rows = visual_rows(glyphs)
        for column in range(4):
            left, right = (0, 186, 307, 424, 600)[column:column + 2]
            within = [[g for g in row if left <= g.x < right] for row in rows]
            data = [(i, glyph_text(row, False)) for i, row in enumerate(within) if row]
            starts = [i for i, (_, value) in enumerate(data) if re.search(HEX, value)]
            for i, j in zip(starts, starts[1:] + [len(data)], strict=True):
                header = data[i][1]
                symbol = re.search(HEX, header)[0]
                name = re.sub(rf"^[{NUMERALS}、]+", "", header.split(symbol)[0]).translate(SIMPLIFY)
                name = name.replace("暌", "睽")
                if "为" in name:
                    lower = upper = by_name[name[0]]
                    short = name[0]
                else:
                    upper, lower = map(by_nature.__getitem__, name[:2])
                    short = name[2:]
                lines = lower["lines"] + upper["lines"]
                palace = None
                for candidate, flips in enumerate(PALACE_FLIPS):
                    pure = [bit ^ (pos in flips) for pos, bit in enumerate(lines)]
                    if pure[:3] == pure[3:]:
                        palace = next(item for item in trigrams if item["lines"] == pure[:3])
                        group = candidate
                        break
                require(palace is not None and groups.get(short) == group,
                        f"天机道 p.62 与卦名对应失败：{name}")
                yao = []
                marks = {}
                raw = [header]
                for _, value in data[i + 1:j]:
                    if row := re.search(rf"({'|'.join(RELATIVES)})({GANZHI})", value):
                        yao.append((normalize_ganzhi(row[2]), row[1]))
                        raw.append(value)
                    elif value in ("世", "应"):
                        require(value not in marks, f"天机道 p.{page} {name} 重复世应标记")
                        marks[value] = 7 - len(yao)
                        raw.append(value)
                expected_shi = (6, 1, 2, 3, 4, 5, 4, 3)[group]
                expected_ying = (expected_shi + 2) % 6 + 1
                require(len(yao) == 6, f"天机道 p.{page} {name} 纳甲爻数量 {len(yao)}")
                if marks != {"世": expected_shi, "应": expected_ying}:
                    differences.append(f"p.{page} {name} 世应原表 {marks}，p.62 分类 {expected_shi}/{expected_ying}")
                stems, relatives = map(list, zip(*reversed(yao), strict=True))
                expected_stems = lower["najia"]["lower"] + upper["najia"]["upper"]
                section_label = f"六十四卦之世应列法 · {compact(header)}"
                if stems != expected_stems:
                    differences.append(f"p.{page} {name} 纳甲原表 {' '.join(stems)}，p.61 {' '.join(expected_stems)}")
                    # 原表误植（如复六二庚辰、鼎九四六五己卯己丑）与同页六亲五行冲突，依 p.61 纳甲总表校订并注明
                    section_label += f"（原表印 {'/'.join(stems)}，已依 p.61 纳甲总表与六亲校订）"
                    stems = list(expected_stems)
                if marks.keys() != {"世", "应"}:
                    raise ValueError(f"天机道 p.{page} {name} 世应标记缺失 {marks}")
                result.append({
                    "number": ord(symbol) - 0x4DC0 + 1, "name": name, "shortName": short, "unicode": symbol,
                    "upperTrigram": upper["key"], "lowerTrigram": lower["key"], "lines": lines,
                    "palace": palace["key"], "palaceLabel": palace["name"] + "宫", "palaceWuxing": palace["wuxing"],
                    "shiYao": marks["世"], "yingYao": marks["应"], "shiYingGroup": PALACE_GROUPS[group],
                    "tianjidaoShiYing": {
                        "page": page, "najiaGanZhi": stems, "sixRelatives": relatives,
                        "source": ref(TIAN, page, section=section_label),
                    },
                })
    result.sort(key=lambda item: item["number"])
    require([item["number"] for item in result] == list(range(1, 65)), "天机道：卦序缺项")
    for difference in differences:
        print(f"天机道表间差异 {difference}")
    return result


YAO_LEVELS = ("下民", "將位", "宰相", "君側", "君位", "終極")  # 人間道 p.7 内嵌图字


def yao_start(line):
    return line.font != "MicrosoftYaHei" and re.match(rf"^{YAO}", compact(line.text))


def yuan_yao(lines, number):
    starts = [i for i, line in enumerate(lines) if yao_start(line)]
    figures = []
    wenyan_parts = []
    for block in blocks_at(lines, starts):
        original_end = next((i for i, line in enumerate(block[1:], 1)
                             if line.font == "MicrosoftYaHei" or compact(line.text).startswith("象曰")), len(block))
        appendix = next((i for i, line in enumerate(block[1:], 1)
                         if re.match(r"^(?:彖曰|文言曰)", compact(line.text))), len(block))
        if appendix < len(block):
            wenyan_parts.append(text(block[appendix:]))
        match = yao_start(block[0])
        label = match[1]
        position = "初二三四五上用".index(label[1] if label[0] in "九六" else label[0]) + 1
        # The first of two consecutive third-line labels in 谦 is printed 六三.
        # Its own explanation begins 二位, and the next line is 九三.
        if number == 15 and position == 3 and not any(item["position"] == 2 for item in figures):
            position, label = 2, "六二"
        if any(item["position"] == position for item in figures):
            continue
        original = compact(text(block[:original_end], ""))[match.end():].split("象曰", 1)[0]
        figures.append({
            "position": position, "label": label, "roleLevel": YAO_LEVELS[position - 1] if position <= 6 else label,
            "original": original, "commentary": text(block[original_end:appendix]),
        })
    figures.sort(key=lambda item: item["position"])
    return figures, "\n\n".join(wenyan_parts)


def ren_sections(pdf, images):
    starts = [(title, page) for _, title, page, _ in pdf.outline() if re.search(HEX, title)]
    require(len(starts) == 64, "人间道：六十四卦书签数量异常")
    result = []
    for index, ((title, start), stop) in enumerate(zip(starts, [p for _, p in starts[1:]] + [
        len(pdf.document) + 1,
    ], strict=True), 1):
        traditional = title.split(chr(0x4DC0 + index - 1))[0]
        lines = pdf.lines(start, stop - 1)
        image_name = f"hex-{index:02}.png"
        page = pdf.document[start - 1]
        figures = page.get_image_info(xrefs=True)
        require(len(figures) == 1 and figures[0]["xref"] > 0, f"{title} 原书图片位于 p.{start}，无法唯一定位")
        figure = figures[0]
        a, b, c, d, _, _ = figure["transform"]
        require(a > 0 and abs(b) < 0.01 and abs(c) < 0.01 and d != 0,
                f"{title} p.{start} 原图坐标矩阵无法无损转正")
        # Render the exact image bounding box directly from the PDF page at 2.5x
        # scale (grayscale, white background, alpha=False) so all 1-bit masks,
        # indexed palettes, and PDF flip transforms composite identically to the
        # printed book and stay sharp on Retina mobile screens.
        clip_rect = pymupdf.Rect(figure["bbox"])
        pix = page.get_pixmap(
            matrix=pymupdf.Matrix(2.5, 2.5),
            clip=clip_rect,
            colorspace=pymupdf.csGRAY,
            alpha=False,
        )
        pix.save(images / image_name)
        display = positions(lines, r"^(?:[卦圭]?圖[中内內曰]?[：:]?|[卦圭]?图中[：:]?)$")
        interpretation = positions(lines, r"^[卦圭]?[圖图][象像][解觧]$")
        interpretation_end = positions(lines, r"^人[間间]道$")
        picture = display[0] if display else None
        exposition = interpretation[0] if interpretation else None
        doctrine = interpretation_end[0] if interpretation_end else None
        image_box = figures[0]["bbox"]
        top_notes = [line for line in lines if line.y <= image_box[3] + 12 and line.x > image_box[2] - 10
                     and line.page == start]
        ke = [line for line in top_notes if re.search(r"之[課课].*之[象像]|之[象像].*之[課课]", compact(line.text))]
        ke_set = set(ke)
        ke_indices = [i for i, l in enumerate(lines) if l in ke_set]
        description = []
        if picture is not None:
            # 严禁越过课象行（修复 #11 地天泰图说误吞下段序卦首行的问题）
            desc_stop = ke_indices[0] if ke_indices and ke_indices[0] > picture else len(lines)
            description = [line for line in lines[picture:desc_stop] if line in top_notes and line not in ke_set]
        desc_set = set(description)
        historical_stop = picture if picture is not None else (ke_indices[0] if ke_indices else len(lines))
        historical = [line for line in lines[:historical_stop] if line in top_notes and line not in ke_set and line not in desc_set]
        if not historical and picture is None:
            historical = [line for line in top_notes if "此卦" in line.text]
        intro_start = (ke_indices[-1] + 1) if ke_indices else None
        intro_end = exposition if exposition is not None else doctrine
        intro_lines = lines[intro_start:intro_end] if (intro_start is not None and intro_end is not None and intro_start < intro_end) else []
        intro_text = text(intro_lines, "")
        if exposition is not None:
            entries = lines[exposition + 1:doctrine]
            bullet_starts = positions(entries, rf"^[{NUMERALS}]+[、．.]")
            interpretations = [text(part, "") for part in blocks_at(entries, bullet_starts)] if bullet_starts else [
                text(entries, ""),
            ]
        else:
            interpretations = []
        body = lines[doctrine + 1:] if doctrine is not None else lines
        yao, wenyan_text = yuan_yao(body, index)
        require([entry["position"] for entry in yao] == list(range(1, 8 if index <= 2 else 7))
                and all(entry["original"] and entry["commentary"] for entry in yao),
                f"人间道 p.{start} {traditional}：爻辞或倪解缺项")
        first_yao = [i for i, line in enumerate(body) if yao_start(line)]
        ren_record = {
            "pageStart": start, "pageEnd": stop - 1, "historicalNote": text(historical, ""),
            "pictureDescription": text(description, ""), "keXiang": text(ke, ""),
            "pictureInterpretations": interpretations, "guaCi": text(body[:first_yao[0]]) if first_yao else text(body),
            "yaoList": yao, "fullText": text(lines), "source": ref(REN, start, stop - 1, traditional),
        }
        if intro_text:
            ren_record["introText"] = intro_text
        if wenyan_text:
            ren_record["wenYanText"] = wenyan_text
        result.append((traditional, f"/hexagrams/{image_name}", ren_record))
    return result


def di_sections(pdf):
    lines = pdf.lines(11)
    end = find_line(lines, "^導言$")
    lines = lines[:end]
    starts = positions(lines, rf"^[{NUMERALS}]+、[^。]+{HEX}$")
    require(len(starts) == 64, f"地脉道：实得 {len(starts)} 卦标题")
    bullet_split = re.compile(r"(?:(?<=^)|(?<=[。！？；]))(?=[一二三四五六七八九十]+、)")
    result = []
    for index, block in enumerate(blocks_at(lines, starts), 1):
        first = block[0]
        heading = compact(first.text)
        require(heading.endswith(chr(0x4DC0 + index - 1)), f"地脉道 p.{first.page} 卦序：{heading}")
        body = block[1:]
        body_flat = text(body, "")
        chunks = [part.strip() for part in bullet_split.split(body_flat) if part.strip()]
        has_bullets = any(re.match(r"^[一二三四五六七八九十]+、", part) for part in chunks)
        if has_bullets:
            if re.match(r"^[一二三四五六七八九十]+、", chunks[0]):
                summary = ""
                points = chunks
            else:
                summary = chunks[0]
                points = chunks[1:]
        else:
            paragraphs = [text(part, "") for part in blocks_at(body, [0] + [
                i for i, line in enumerate(body[1:], 1) if line.x - min(l.x for l in pdf.pages[line.page]) >= 14
            ])]
            summary = paragraphs[0]
            points = paragraphs[1:]
        result.append({
            "pageStart": first.page, "pageEnd": block[-1].page, "summary": summary,
            "points": points, "fullText": text(block),
            "source": ref(DI, first.page, block[-1].page, heading),
        })
    return result


def ming_shen(pdf):
    rows = []
    for line in pdf.lines(16, 16):
        match = re.fullmatch(rf"([正一二三四五六七八九十]+)([{BRANCHES}]{{22}})", compact(line.text))
        if not match:
            continue
        label, cells = match.groups()
        # 子时、午时两列的「命身」共用同一个地支格。
        cells = cells[0] + cells[:12] + cells[11:]
        rows.append({
            "month": len(rows) + 1, "monthLabel": label + "月",
            "cells": {branch: {"ming": cells[i * 2], "shen": cells[i * 2 + 1]}
                      for i, branch in enumerate(BRANCHES)},
        })
    require(len(rows) == 12, "天机道 p.16：命身表缺行")
    return {"rows": rows, "source": ref(TIAN, 16, section="安命宫及身宫表")}


def ziwei_notes(notes):
    paragraphs = [line.lstrip(" \t").strip() for line in notes.splitlines()]
    song_line = next(line for line in paragraphs if line.startswith("肺寅大卯胃辰宫"))
    song, association, *_ = song_line.split("。")
    meridians = {part[0]: part[1:] for part in association.split("，") if part and part[0] in BRANCHES}
    require(len(meridians) == 12, "笔记：十二经脉对应缺项")
    charts = defaultdict(list)
    for line in paragraphs:
        if match := re.fullmatch(r"([子丑寅卯辰巳午未申酉戌亥己戊])（(.+)）", line):
            key = match[1].translate(str.maketrans("己戊", "巳戌"))
            charts[key].append(match[2])
    palaces = []
    for branch in BRANCHES:
        label, part, *_ = charts[branch]
        # 仅将笔记中末尾误录的“官”校为“宫”（如“官禄官”→“官禄宫”，避免误改首字“官”）
        palace_name = re.sub(r"官$", "宫", label.split("：")[0])
        palaces.append({"branch": branch, "palaceName": palace_name,
                        "bodyPart": part, "meridian": meridians[branch]})
    sihua_text = next(line for line in paragraphs if line.startswith("四化星："))
    sihua = [{"name": m[1], "meaning": m[2]} for m in re.finditer(r"(化[科权禄忌])星性：([^；。]+)", sihua_text)]
    group_line = next(line for line in paragraphs if line.startswith("诸星分南斗星和北斗星"))
    stars = []
    seen_stars = set()
    for group, members in re.findall(r"(南斗星|北斗星)：([^；。]+)", group_line):
        for member in re.split(r"[、，]", members):
            name = member.removesuffix("星")
            variant = "紫薇" if name == "紫微" else name
            records = [line for line in paragraphs if re.match(rf"^(?:{name}|{variant})(?:（[^）]*）)?星性", line)]
            require(records, f"笔记：{name} 星性段落未定位")
            stars.append({"name": name, "group": group, "traits": records[0].split("星性：", 1)[1]})
            seen_stars.add(name)
    # 补充原笔记总览句漏列但正文单段写明“星性：”的星曜（如北斗主星「巨门」及财星「禄存」）
    extra_star_groups = {"巨门": "北斗星（补自正文星性）", "禄存": "辅星 · 财星"}
    for line in paragraphs:
        if m := re.match(r"^([\u4e00-\u9fff]{2,3})(?:（[^）]*）)?星性[：:](.+)", line):
            sname = "紫微" if m[1] == "紫薇" else m[1]
            if sname not in seen_stars and not sname.startswith("化"):
                stars.append({"name": sname, "group": extra_star_groups.get(sname, "诸星"), "traits": m[2].strip()})
                seen_stars.add(sname)
    patterns = []
    seen_patterns = set()

    def add_pattern(name, condition, meaning):
        key = (name.strip(), condition.strip(), meaning.strip())
        if key not in seen_patterns:
            seen_patterns.add(key)
            patterns.append({"name": key[0], "condition": key[1], "meaning": key[2]})

    for line in paragraphs:
        cleaned = re.sub(r"^【[^】]+】", "", line).strip()
        if match := re.match(
            r"^([^（：:]{2,15}格|紫府坐桓|七杀朝斗|月朗天门|日照雷门|泛水桃花|英星入命|水澄桂萼|日月夹命|日月科禄丑未中)（(.+?)）[：:，,]?\s*(.+)",
            cleaned,
        ):
            add_pattern(*match.groups())
        elif match := re.match(
            r"^(巨日格|雄宿朝元格|日月夹命|日月反背格|水澄桂萼|机月同梁)[：:]\s*(.+)",
            cleaned,
        ):
            add_pattern(match[1], "笔记原论", match[2])
        elif match := re.match(r"^(.+?)[：:]\s*((?:半空折翅|天罗地网).+)$", cleaned):
            add_pattern("半空折翅" if "半空折翅" in match[2] else "天罗地网", match[1], match[2])
        elif match := re.match(r"^(.+?)=\s*([\u4e00-\u9fff]{2,8}格)$", cleaned):
            add_pattern(match[2], match[1], cleaned)
        elif "火贪格" in cleaned:
            part = cleaned[cleaned.index("火贪格"):]
            add_pattern("火贪格", "贪狼、七杀、破军最希望遇到火星、铃星", part)
    face = [{"topic": m[1], "content": m[2]} for line in paragraphs
            if (m := re.match(r"^(面相|气色)[：:—]+(.+)", line))]
    return {
        "twelvePalaces": palaces, "sihua": sihua, "stars": stars, "patterns": patterns, "faceAndQi": face,
        "yangzhaiNotes": [line for line in paragraphs if "阳宅" in line], "rawFullText": notes, "source": ref(NOTES),
    }, song + "。" + association + "。", meridians


def tianji(pdf, di, ren, notes):
    page = pdf.lines(15, 15)
    hair = [compact(line.text) for line in page if re.match(r"^(子午卯酉|寅申巳亥|辰戍丑未)", line.text) and line.y < 310]
    sleep = [rule for line in page if 330 < line.y < 375 for rule in compact(line.text).split("。")
             if re.match(r"^(子午卯酉|寅申巳亥|辰戌丑未)", rule)]

    def hour_rules(rules):
        require(len(rules) == 3, "天机道 p.15 定时诀分组缺项")
        return [{"group": rule[:4], "branches": list(rule[:4].replace("戍", "戌")), "rule": rule} for rule in rules]

    ziwei, song, meridians = ziwei_notes(notes)
    return {
        "dimaidaoPrefaceAndGeo": {"preface": di.text(4, 9), "geoChapter": di.text(10, 10),
                                 "source": ref(DI, 4, 10, "序言、地理篇")},
        "ziweiBirthHour": {"hairWhorlRules": hour_rules(hair), "sleepPostureRules": hour_rules(sleep),
                          "source": ref(TIAN, 15, section="定生时诀")},
        "mingShenTable": ming_shen(pdf), "ziweiNotes": ziwei,
        "huangjiExamples": {"excerpt": pdf.text(72, 75), "source": ref(TIAN, 72, 75, "皇极经世之易数推算法")},
        "renjiandaoYaoLevelGuide": {
            "introText": ren.text(7, 7),
            "levels": [{"position": i, "title": title, "meaning": f"第{'一二三四五六'[i-1]}爻：{title}"}
                       for i, title in enumerate(YAO_LEVELS, 1)],
            "source": ref(REN, 7, section="易經中的「人間道」／水雷屯定位圖"),
        },
    }, song, meridians


def wuxing(pdf, di_pdf, trigrams, nei, herbs, song, meridians):
    lines = pdf.lines(5, 12)
    pal_start = positions(lines, r"^\([一二三四五]\)、[中东西南北]宫$")
    stars_start = positions(lines, r"^<[一二三四五]>、[木火土金水]星")
    require(len(pal_start) == len(stars_start) == 5, f"天机道：五宫、五星边界 {pal_start} / {stars_start}")

    def excerpts(starts, stop):
        return [{"title": re.sub(r"^[<(][一二三四五][>)]、", "", compact(block[0].text)),
                 "excerpt": text(block[1:]), "source": ref(TIAN, block[0].page, block[-1].page, block[0].text)}
                for block in blocks_at(lines[:stop], starts)]

    palace = excerpts(pal_start, find_line(lines, "^二、五星$"))
    stars = []
    ancient_start = positions(lines, r"^\([一二三四]\)、(?:火星|填星|太白星|辰星)")
    ancient_end = find_line(lines, "^两国将战，可见日晕")
    ancient = dict(zip("火土金水", blocks_at(lines[:ancient_end], ancient_start), strict=True))
    for key, block in zip("木火土金水", blocks_at(lines[:find_line(lines, "^吾人如将此五星")], stars_start), strict=True):
        title, prose = block[0].text.split("：", 1)
        extra = ancient.get(key, [])
        excerpt = "\n".join([prose, *[line.text for line in block[1:]], *[line.text for line in extra]])
        stars.append({"title": re.sub(r"^<[一二三四五]>、", "", title), "excerpt": excerpt,
                      "source": ref(TIAN, block[0].page, (extra or block)[-1].page, "五星")})
    table = pdf.lines(15, 15)
    get = lambda regex: compact(table[find_line(table, regex)].text)
    stem_polarities = get("^阴阳[阳阴]{10}$")[2:]
    stem_elements = "木木火火土土金金水水"  # p.15 merged element cells
    branch_polarities = get("^阴阳[阳阴]{12}$")[2:]
    branch_elements = get("^五行[木火土金水]{12}$")[2:]
    zodiacs = get("^生肖[鼠牛虎兔龙蛇马羊猴鸡狗猪]{12}$")[2:]
    stem_numbers = compact(next(s.text for s in pdf.lines(48, 48) if re.match(r"^配数[1-9]{10}$", compact(s.text))))[2:]
    trigram_numbers = dict(zip("12346789", "坎坤震巽乾兑艮离"))
    river = ((3, 8), (2, 7), (5, 10), (4, 9), (1, 6))  # p.48 地支取数
    tiangan = [{"stem": stem, "yinyang": stem_polarities[i], "wuxing": stem_elements[i],
                "luoshuNumber": int(stem_numbers[i]), "trigram": trigram_numbers[stem_numbers[i]]}
               for i, stem in enumerate(STEMS)]
    dizhi = []
    for i, branch in enumerate(BRANCHES):
        start = (23 + i * 2) % 24
        dizhi.append({
            "branch": branch, "yinyang": branch_polarities[i], "wuxing": branch_elements[i], "zodiac": zodiacs[i],
            "hetuNumbers": river[list(ELEMENTS).index(branch_elements[i])], "meridian": meridians[branch],
            "hours": f"{start:02}:00–{(start + 2) % 24:02}:00",
        })
    sound = []
    for line in pdf.lines(17, 17):
        if not 85 < line.y < 215:
            continue
        for value in re.finditer(rf"({GANZHI})({GANZHI})([^甲乙丙丁戊己庚辛壬癸]+?[木火土金水])(?={GANZHI}|$)", compact(line.text)):
            for gz in (value[1], value[2]):
                sound.append({"ganzhi": normalize_ganzhi(gz), "nayin": value[3], "wuxing": value[3][-1]})
    require(len(sound) == 60, f"天机道 p.17：花甲纳音 {len(sound)} 项")
    chapter = next(c for c in nei["chapters"] if "阴阳应象大论" in c["title"])
    relationships = [("东", "春", "肝", "胆", "苍", "酸", "怒", "目"),
                     ("南", "夏", "心", "小肠", "赤", "苦", "喜", "舌"),
                     ("中", "四季交替", "脾", "胃", "黄", "甘", "思", "口"),
                     ("西", "秋", "肺", "大肠", "白", "辛", "忧", "鼻"),
                     ("北", "冬", "肾", "膀胱", "黑", "咸", "恐", "耳")]
    outputs = []
    for i, (name, key) in enumerate(ELEMENTS.items()):
        direction, season, zang, fu, color, flavor, emotion, orifice = relationships[i]
        matches = [p for p in chapter["paragraphs"] if p["kind"] == "original" and
                   re.search(rf"{direction}(?:央|方)生.", p["text"])]
        require(len(matches) == 1, f"黄帝内经：{direction}方五行摘录有 {len(matches)} 段")
        quote = matches[0]
        gt = herbs["generalTheory"]
        gt_flat = re.sub(r"\n+", "\n", gt)
        taste_line = re.search(r"一、五味之义[^\n]+", gt_flat)[0]
        color_line = re.search(r"二、五色之义[^\n]+", gt_flat)[0]
        use_line = re.search(r"三、五味之用[\s\S]+?(?=四、)", gt_flat)[0].replace("\n", "")
        mer_line = re.search(rf"[^\n。]*性属{name}[^\n。]*。", gt_flat)[0]
        bx_line = re.search(rf"{zang}苦[^\n]+。", gt_flat)[0]
        taste_part = next(p for p in re.split(r"──凡药|，|。", taste_line) if f"{flavor}属{name}入{zang}" in p)
        color_part = next(p for p in re.split(r"──|，|。", color_line) if f"属{name}入{zang}" in p)
        use_part = next(p for p in re.split(r"──凡药|，|。", use_line) if p.startswith(f"{flavor}者"))
        summary = f"{taste_part}，{color_part}；{use_part}。{mer_line}{bx_line}"
        keys = list(ELEMENTS.values())
        outputs.append({
            "key": key, "name": name, "generates": keys[(i + 1) % 5], "controls": keys[(i + 2) % 5],
            "generatedBy": keys[(i - 1) % 5], "controlledBy": keys[(i - 2) % 5],
            "tiangan": [entry["stem"] for entry in tiangan if entry["wuxing"] == name],
            "dizhi": [entry["branch"] for entry in dizhi if entry["wuxing"] == name],
            "hetuNumbers": "、".join(map(str, river[i])),
            "trigrams": [item["key"] for item in trigrams if item["wuxing"] == key],
            "zangfu": {"zang": zang, "fu": fu, "season": season, "direction": direction, "color": color,
                       "flavor": flavor, "emotion": emotion, "orifice": orifice},
            "tianjiGongStar": ["东宫／木星", "南宫／火星", "中宫／填星(土星)", "西宫／太白星", "北宫／辰星"][i],
            "neijingQuotes": [{"chapter": chapter["title"], "text": quote["text"], "source": ref(NEI, quote["page"])}],
            "shennongSummary": summary,
        })
    p48_text = compact(pdf.text(48, 48))
    p53_text = compact(pdf.text(53, 53))
    p56_text = compact(pdf.text(56, 56))
    p74_text = compact(pdf.text(74, 74))
    di_preface = compact(di_pdf.text(4, 9))
    hetu_quote = re.search(r"是把十二地支，配以河图之数来取的。[^列]+", p48_text)[0]
    luoshu_quote = re.search(r"古人以天干纳于八卦的后天数，亦即洛书来配取的。[^图]+", p48_text)[0]
    change_quote = re.search(r"先天卦求出，元堂又定位[^。]+就是后天卦。", p53_text)[0]
    dayun_quote = re.search(r"先天卦：由先天卦之元堂起一岁，阳爻管九年。阴爻管六年。", p56_text)[0]
    san_cai_quote = re.search(r"天、人、地三才，各占三分之一[^。]+。", p74_text)[0]
    ming_yun_quote = re.search(r"易經上傳雲，吾人仰觀天文[^。]+。[^。]+即為連絡管道。", di_preface)[0]
    return {
        "elements": outputs,
        "xiantianVsHoutian": [
            {
                "dimension": "八卦数序",
                "xiantian": "先天八卦序（1–8）：" + "、".join(f"{item['xiantian']['number']}{item['name']}" for item in trigrams),
                "houtian": "后天洛书序（1–9，五寄中宫）：" + "、".join(
                    f"{item['houtian']['luoshuNumber']}{item['name']}"
                    for item in sorted(trigrams, key=lambda item: item["houtian"]["luoshuNumber"])
                ),
                "source": ref(TIAN, 49, section="依洛书起卦；先天数序按伏羲八卦"),
            },
            {
                "dimension": "方位与体用",
                "xiantian": "先天为体（天地定位）：" + "、".join(
                    item["xiantian"]["direction"] + item["name"]
                    for item in sorted(trigrams, key=lambda item: item["xiantian"]["angleDeg"])
                ) + "。《地脉道》亦言风水阴阳龙据先天八卦纳甲取配。",
                "houtian": "后天为用（阳宅九宫长幼）：" + "、".join(
                    f"{item['houtian']['direction']}{item['name']}({item['houtian']['familyRole']})"
                    for item in sorted(trigrams, key=lambda item: item["houtian"]["angleDeg"])
                ) + "。",
                "source": ref(NOTES, section="卷首后天八卦家庭成员图；《地脉道》地理篇"),
            },
            {
                "dimension": "河图 vs 洛书",
                "xiantian": f"地支河图取数（生成数）：{hetu_quote}",
                "houtian": f"天干洛书配数（后天数）：{luoshu_quote}",
                "source": ref(TIAN, 48, section="八字取数：天干配数与地支取数"),
            },
            {
                "dimension": "易经推命先后天卦",
                "xiantian": f"由四柱天地数相荡得先天卦，定元堂爻。{dayun_quote}",
                "houtian": f"{change_quote}（另坎为水、水雷屯、水山蹇三至尊卦九五/上六按阴阳令特例变易）。",
                "source": ref(TIAN, 53, 56, section="先天卦换后天卦；行流年大运"),
            },
            {
                "dimension": "先天命 vs 后天运",
                "xiantian": f"先天为命（天文、紫微斗数与易经推命）：{ming_yun_quote}",
                "houtian": f"后天为运（阳宅地脉定位与人间道修为）：{san_cai_quote}",
                "source": ref(TIAN, 74, section="《地脉道》序言第 7 页与《天机道》三才总论"),
            },
        ],
        "tianganTable": tiangan, "dizhiTable": dizhi, "nayinJiazi": sound,
        "meridianSong": {"text": song, "source": ref(NOTES, section="《天纪》—天机道02听课笔记")},
        "tianjiFivePalaces": palace, "tianjiFiveStars": stars,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, default=DEFAULT_SOURCE)
    args = parser.parse_args()
    directory = args.source_dir.resolve()
    expected = {REN: 146, TIAN: 75, DI: 65, SHANG: 209, JIN: 419, HERBS: 154, NEI: 461, CASES: 93}
    docs = {name: read_doc(directory, name) for name in (NOTES, GEN, DIARY)}
    pdfs = {file: Pdf(directory, file, count) for file, count in expected.items()}
    ren, tian, di = (pdfs[name] for name in (REN, TIAN, DI))
    excluded = [
        {"file": f"文稿/{name}", "reason": f"无关书籍《唐卡的故事之男女双修》的{part}扫描件"}
        for name, part in (("cov001.pdg", "封面"), ("cov002.pdg", "封面"), ("leg001.pdg", "版权页"))
    ]
    for entry in excluded:
        require((directory / entry["file"]).is_file(), f"预期排除的源文件不存在：{entry['file']}")

    with TemporaryDirectory(prefix=".corpus-", dir=ROOT / "public") as workspace:
        workspace = Path(workspace)
        image_dir = workspace / "hexagrams"
        image_dir.mkdir()
        trigrams = bagua(tian, docs[NOTES])
        hexagrams = shi_ying(tian, trigrams)
        for item, (traditional, image, literal), geography in zip(
            hexagrams, ren_sections(ren, image_dir), di_sections(di), strict=True,
        ):
            item.update(traditionalName=traditional, imagePath=image, renjiandao=literal, dimaidao=geography)
        shang, shang_formulas = shanghan(pdfs[SHANG])
        jin, jin_formulas = jingui(pdfs[JIN])
        herbs = shennong(pdfs[HERBS])
        nei = neijing(pdfs[NEI])
        clin = clinical(pdfs[CASES], docs[GEN], docs[DIARY], unique(shang_formulas + jin_formulas))
        tianji_data, song, meridians = tianji(tian, di, ren, docs[NOTES])
        wuxing_data = wuxing(tian, di, trigrams, nei, herbs, song, meridians)
        included = [
            (REN, "天纪", "hexagrams64, tianji", f"{len(hexagrams)} 卦、{len(list(image_dir.glob('*.png')))} 幅原图"),
            (TIAN, "天纪", "bagua, hexagrams64, wuxing, tianji", f"{len(trigrams)} 卦、{len(hexagrams)} 世应表、144 命身格"),
            (DI, "天纪", "hexagrams64, tianji", f"{len(hexagrams)} 卦阳宅解"),
            (NOTES, "天纪", "bagua, wuxing, tianji", f"{len(tianji_data['ziweiNotes']['stars'])} 颗星曜、{len(tianji_data['ziweiNotes']['patterns'])} 项格局"),
            (SHANG, "人纪", "shanghanlun", f"{len(shang['clauses'])} 条"),
            (JIN, "人纪", "jingui", f"{len(jin['chapters'])} 篇（含续伤寒篇）"),
            (HERBS, "人纪", "shennong, wuxing", f"{len(herbs['herbs'])} 个药目"),
            (NEI, "人纪", "neijing, wuxing", f"{len(nei['chapters'])} 篇"),
            (CASES, "地纪与临床", "clinical", f"{len(clin['yian']['cases'])} 则日期条目"),
            (GEN, "地纪与临床", "clinical", f"{len(clin['genzhen']['sections'])} 节"),
            (DIARY, "地纪与临床", "clinical", f"{len(clin['dijiDiary']['entries'])} 篇"),
        ]
        # SOURCE_DATE_EPOCH allows byte-identical reruns, using the newest source
        # mtime as a default snapshot timestamp.
        epoch = os.environ.get("SOURCE_DATE_EPOCH")
        if epoch is None:
            epoch = max(int((directory / file).stat().st_mtime) for file, *_ in included)
        manifest = {
            "generatedAt": datetime.fromtimestamp(int(epoch), timezone.utc).isoformat(),
            "sourceDirectory": str(directory), "includedFiles": [
                {"file": file, "category": category, "pages": expected.get(file),
                 "chars": len(pdfs[file].text() if file in pdfs else docs[file]),
                 "moduleTarget": target, "itemCountLabel": count}
                for file, category, target, count in included
            ], "excludedFiles": excluded,
            "totals": {
                "documentsIncluded": len(included), "hexagrams": len(hexagrams), "hexagramImages": len(list(image_dir.glob("*.png"))),
                "shanghanClauses": len(shang["clauses"]), "jinguiChapters": len(jin["chapters"]),
                "shennongHerbs": len(herbs["herbs"]), "neijingChapters": len(nei["chapters"]),
                "clinicalCases": len(clin["yian"]["cases"]), "dijiEntries": len(clin["dijiDiary"]["entries"]),
            },
        }
        require(len(clin["dijiDiary"]["entries"]) == 8 and len(clin["yian"]["cases"]) >= 100, "临床分段不完整")
        require(len(shang["clauses"]) >= 350 and len(herbs["herbs"]) >= 320, "人纪条文或药目不完整")
        data_dir = workspace / "data"
        data_dir.mkdir()
        for name, value in {
            "manifest": manifest, "bagua": trigrams, "hexagrams64": hexagrams, "wuxing": wuxing_data,
            "tianji": tianji_data, "shanghanlun": shang, "jingui": jin, "shennong": herbs,
            "neijing": nei, "clinical": clin,
        }.items():
            (data_dir / f"{name}.json").write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        for folder in (data_dir, image_dir):
            target = ROOT / "public" / folder.name
            target.mkdir(exist_ok=True)
            for item in sorted(folder.iterdir()):
                item.replace(target / item.name)
        print(json.dumps(manifest["totals"], ensure_ascii=False))


if __name__ == "__main__":
    main()
