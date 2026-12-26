#!/usr/bin/env python3
"""
Tu dong doc cac tep PDF / DOCX / TEX / TXT trong thu muc incoming-pdfs/
va cap nhat (gop, chong trung lap) vao data/shared-bank.json.
"""

from __future__ import annotations

import base64
import datetime as dt
import hashlib
import json
import os
import re
import sys
import unicodedata
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
INCOMING_DIR = ROOT_DIR / "incoming-pdfs"
BANK_PATH = ROOT_DIR / "data" / "shared-bank.json"

SUPPORTED_EXTS = {".pdf", ".docx", ".tex", ".txt"}

SUBJECT_PATTERNS = [
    ("lsdl", [r"lịch\s*sử\s*(?:và|&)\s*địa\s*lí", r"\bls\s*&\s*đl\b", r"\blsdl\b"]),
    ("ktpl", [r"kinh\s*tế\s*(?:và|&)\s*pháp\s*luật", r"\bgdkt\s*&?\s*pl\b", r"\bktpl\b"]),
    ("gdcd", [r"giáo\s*dục\s*công\s*dân", r"\bgdcd\b"]),
    ("khtn", [r"khoa\s*học\s*tự\s*nhiên", r"\bkhtn\b"]),
    ("lit", [r"ngữ\s*văn", r"\bngu[\s_-]*van\b", r"\bmon\s*van\b"]),
    ("eng", [r"tiếng\s*anh", r"\btieng[\s_-]*anh\b", r"\benglish\b"]),
    ("phy", [r"vật\s*l[íi]", r"\bvat[\s_-]*l[iy]\b"]),
    ("chem", [r"hóa\s*học", r"\bhoa[\s_-]*hoc\b"]),
    ("bio", [r"sinh\s*học", r"\bsinh[\s_-]*hoc\b"]),
    ("hist", [r"lịch\s*sử", r"\blich[\s_-]*su\b"]),
    ("geo", [r"địa\s*l[íi]", r"\bdia[\s_-]*l[iy]\b"]),
    ("tech", [r"công\s*nghệ", r"\bcong[\s_-]*nghe\b"]),
    ("it", [r"tin\s*học", r"\btin[\s_-]*hoc\b", r"\bmon\s*tin\b"]),
    ("math", [r"\btoán(?:\s*học)?\b", r"\btoan[\s_-]*(?:hoc)?\b"]),
]

DEFAULT_COMP_MAP = {
    "math": "TD",
    "it": "NLa",
    "lit": "ĐH",
    "eng": "KTNN",
    "khtn": "NTKHTN",
    "phy": "NTVL",
    "chem": "NTHH",
    "bio": "NTSH",
    "lsdl": "NTLS",
    "hist": "NTLS",
    "geo": "NTĐL",
    "gdcd": "ĐCHV",
    "ktpl": "ĐCHV",
    "tech": "NTCN",
}


def strip_accents(text: str) -> str:
    nfkd = unicodedata.normalize("NFD", str(text or "").lower())
    return "".join(ch for ch in nfkd if unicodedata.category(ch) != "Mn").replace("đ", "d")


def normalize_ws(text: str) -> str:
    return re.sub(r"\s+", " ", str(text or "")).strip()


def compute_content_hash(subject: str, grade: int, qtype: str, content: str) -> str:
    sig = f"{subject}|{int(grade)}|{qtype}|{normalize_ws(content)}"
    return hashlib.sha256(sig.encode("utf-8")).hexdigest()


def is_page_footer_line(line: str) -> bool:
    ln = line.strip()
    if not ln:
        return True
    if re.match(r"^(?:trang\s*)?\d+\s*/\s*\d+(?:\s*[-–]\s*mã\s*đề.*)?$", ln, re.I):
        return True
    if re.match(r"^mã\s*đề(?:\s*thi)?\s*[:\-]?\s*\d{2,5}$", ln, re.I):
        return True
    if re.match(r"^iexam(?:\s*[·•\-–—|]\s*iexam\.vn)?$", ln, re.I):
        return True
    if re.match(r"^https?://(?:www\.)?iexam\.vn\b", ln, re.I):
        return True
    if re.match(r"^iexam\.vn$", ln, re.I):
        return True
    return False


def detect_subject_grade(text: str, filename: str, extra_meta: str = "") -> tuple[str, int]:
    head_lines = "\n".join(str(text or "").splitlines()[:30])
    combined = f"{extra_meta}\n{filename}\n{head_lines}".strip()
    combined_no_acc = strip_accents(combined)

    subject = "math"
    for subj_id, pats in SUBJECT_PATTERNS:
        if any(re.search(p, combined, re.I) or re.search(p, combined_no_acc, re.I) for p in pats):
            subject = subj_id
            break

    grade = 12
    m_gr = re.search(
        r"(?:toán(?:\s*học)?|tin(?:\s*học)?|ngữ\s*văn|tiếng\s*anh|vật\s*l[íi]|hóa\s*học|sinh\s*học|lịch\s*sử|địa\s*l[íi]|khtn|gdcd|ktpl|công\s*nghệ|lớp|lop|toan|tin)[\s_:\-,]*(1[0-2]|[6-9])\b",
        combined,
        re.I,
    )
    if not m_gr:
        m_gr = re.search(r"(?:^|[^0-9])(1[0-2]|[6-9])(?:[^0-9]|$)", filename)
    if m_gr:
        g = int(m_gr.group(1))
        if 6 <= g <= 12:
            grade = g

    if subject in {"phy", "chem", "bio", "hist", "geo", "ktpl"} and grade < 10:
        grade = 10
    if subject in {"khtn", "lsdl", "gdcd"} and grade > 9:
        grade = 9
    return subject, grade


def extract_pdf_with_meta(path: Path) -> tuple[str, dict[str, str]]:
    try:
        from pypdf import PdfReader
    except ImportError:
        try:
            from PyPDF2 import PdfReader  # type: ignore
        except ImportError as exc:
            raise RuntimeError("Missing PDF library. Install with: pip install pypdf") from exc

    reader = PdfReader(str(path))
    meta_obj = reader.metadata or {}
    meta_title = str(getattr(meta_obj, "title", None) or meta_obj.get("/Title") or "").strip()
    meta_creator = str(getattr(meta_obj, "creator", None) or meta_obj.get("/Creator") or "").strip()
    meta_producer = str(getattr(meta_obj, "producer", None) or meta_obj.get("/Producer") or "").strip()
    is_iexam = bool(re.search(r"iexam", f"{meta_creator} {meta_producer}", re.I))

    pages = []
    for p_idx, page in enumerate(reader.pages, start=1):
        txt = page.extract_text() or ""
        raw_lines = [ln.strip() for ln in txt.splitlines() if ln.strip()]
        saw_iexam_footer = any(re.search(r"iexam", ln, re.I) for ln in raw_lines)
        lines = [ln for ln in raw_lines if not is_page_footer_line(ln)]
        if lines:
            last_ln = lines[-1]
            if last_ln == str(p_idx) or ((is_iexam or saw_iexam_footer) and re.match(r"^\d{1,3}$", last_ln)):
                lines.pop()
        pages.append("\n".join(lines))
    return "\n".join(pages).strip(), {
        "title": meta_title,
        "creator": meta_creator,
        "producer": meta_producer,
        "is_iexam": "1" if is_iexam else "0",
        "num_pages": str(len(reader.pages)),
    }


def extract_text_from_pdf(path: Path) -> str:
    txt, _ = extract_pdf_with_meta(path)
    return txt


def extract_text_from_docx(path: Path) -> str:
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    lines: list[str] = []
    with zipfile.ZipFile(path, "r") as zf:
        xml_bytes = zf.read("word/document.xml")
    root = ET.fromstring(xml_bytes)
    body = root.find("w:body", ns)
    if body is None:
        return ""
    for child in body:
        tag = child.tag.split("}")[-1]
        if tag == "p":
            parts = []
            for elem in child.iter():
                et = elem.tag.split("}")[-1]
                if et == "t" and elem.text:
                    parts.append(elem.text)
                elif et == "tab":
                    parts.append("\t")
                elif et == "br":
                    parts.append("\n")
            line = "".join(parts).strip()
            if line:
                lines.append(line)
        elif tag == "tbl":
            for tr in child.findall("w:tr", ns):
                cells = []
                for tc in tr.findall("w:tc", ns):
                    t_parts = [t.text for t in tc.findall(".//w:t", ns) if t.text]
                    cells.append(" ".join(t_parts).strip())
                row_txt = " | ".join(c for c in cells if c)
                if row_txt:
                    lines.append(row_txt)
    return "\n".join(lines)


def extract_text(path: Path) -> str:
    ext = path.suffix.lower()
    if ext == ".pdf":
        return extract_text_from_pdf(path)
    if ext == ".docx":
        return extract_text_from_docx(path)
    return path.read_text(encoding="utf-8", errors="replace")


def read_brace_group(text: str, start_idx: int) -> tuple[str, int] | None:
    i = start_idx
    while i < len(text) and text[i].isspace():
        i += 1
    if i >= len(text) or text[i] != "{":
        return None
    depth = 0
    content_start = i + 1
    while i < len(text):
        if text[i] == "\\":
            i += 2
            continue
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return text[content_start:i], i + 1
        i += 1
    return None


def clean_latex_text(s: str) -> str:
    s = re.sub(r"\\(?:True|allowbreak|noindent)\b", "", str(s or ""))
    s = re.sub(r"\\hfill\b", " ", s)
    return re.sub(r"\s+\n", "\n", s).strip()


def parse_latex_ex_test(raw: str) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for m in re.finditer(r"\\begin\{(ex|bt)\}([\s\S]*?)\\end\{\1\}", raw):
        env, body = m.group(1), m.group(2)
        level_hint = ""
        id_m = re.search(r"%?\[[0-9A-Za-z]{3}([NBHVC])[0-9]-[0-9]\]", body)
        if id_m:
            ch = id_m.group(1)
            level_hint = "biet" if ch in ("N", "B") else ("hieu" if ch == "H" else "vd")
            body = body.replace(id_m.group(0), "")

        solution = ""
        lg_idx = body.find("\\loigiai")
        if lg_idx >= 0:
            grp = read_brace_group(body, lg_idx + 8)
            if grp:
                solution = clean_latex_text(grp[0])
                body = body[:lg_idx] + body[grp[1]:]

        tf_idx = body.find("\\choiceTF")
        ch_idx = body.find("\\choice") if tf_idx < 0 else -1
        sa_idx = body.find("\\shortans")

        if tf_idx >= 0:
            stem = clean_latex_text(body[:tf_idx])
            cursor = tf_idx + 9
            tf_items = []
            for k in range(4):
                g = read_brace_group(body, cursor)
                if not g:
                    break
                cursor = g[1]
                tf_items.append({
                    "text": clean_latex_text(g[0]),
                    "correct": bool(re.search(r"\\True\b", g[0])),
                    "level": ["biet", "hieu", "hieu", "vd"][k],
                })
            if stem and len(tf_items) == 4:
                results.append({"type": "tf", "level": level_hint or "hieu", "content": stem, "tfItems": tf_items, "solution": solution})
        elif ch_idx >= 0:
            stem = clean_latex_text(body[:ch_idx])
            cursor = ch_idx + 7
            opts = []
            ans = "A"
            for k in range(4):
                g = read_brace_group(body, cursor)
                if not g:
                    break
                cursor = g[1]
                if re.search(r"\\True\b", g[0]):
                    ans = "ABCD"[k]
                opts.append(clean_latex_text(g[0]))
            while len(opts) < 4:
                opts.append("")
            if stem:
                results.append({"type": "mcq", "level": level_hint or "biet", "content": stem, "options": opts, "answer": ans, "solution": solution})
        elif sa_idx >= 0:
            stem = clean_latex_text(body[:sa_idx])
            cursor = sa_idx + 9
            if cursor < len(body) and body[cursor] == "[":
                cb = body.find("]", cursor)
                if cb > cursor:
                    cursor = cb + 1
            g = read_brace_group(body, cursor)
            ans = clean_latex_text(g[0]) if g else ""
            if stem:
                results.append({"type": "short", "level": level_hint or "hieu", "content": stem, "answer": ans, "solution": solution})
        else:
            stem = clean_latex_text(body)
            if stem:
                results.append({"type": "essay", "level": level_hint or ("vd" if env == "bt" else "hieu"), "content": stem, "solution": solution})
    return results


def parse_answer_table_section(ans_text: str) -> tuple[dict[int, str], dict[int, list[bool]], dict[int, str]]:
    mcq_map: dict[int, str] = {}
    tf_map: dict[int, list[bool]] = {}
    short_map: dict[int, str] = {}
    if not ans_text:
        return mcq_map, tf_map, short_map

    # Merge wrapped "Đáp" / "án ..." lines from iExam tables
    raw_lines = [ln.strip() for ln in ans_text.splitlines() if ln.strip()]
    lines: list[str] = []
    idx_ln = 0
    while idx_ln < len(raw_lines):
        if re.match(r"^Đáp$", raw_lines[idx_ln], re.I) and idx_ln + 1 < len(raw_lines) and re.match(r"^án\b", raw_lines[idx_ln + 1], re.I):
            lines.append(f"Đáp {raw_lines[idx_ln + 1]}")
            idx_ln += 2
        else:
            lines.append(raw_lines[idx_ln])
            idx_ln += 1

    # Track current section inside answer key
    sec = "auto"

    def _assign_cell(qnum: int, raw_val: str) -> None:
        val = str(raw_val or "").strip()
        if not qnum or not val:
            return
        compact_tf = re.sub(r"[\s,\-\/;]+", "", val)
        if re.match(r"^[A-Da-d]$", val) and sec in ("auto", "mcq"):
            mcq_map.setdefault(qnum, val.upper())
        elif re.match(r"^[ĐSđsDd]{4}$", compact_tf) and sec in ("auto", "tf"):
            chars = re.findall(r"[ĐSđsDd]", val)[:4]
            tf_map.setdefault(qnum, [c.upper() in ("Đ", "D") for c in chars])
        elif sec == "short":
            short_map.setdefault(qnum, val)

    i = 0
    while i < len(lines):
        ln = lines[i]
        low = ln.lower()
        if re.search(r"phần\s*i\b|nhiều (?:phương án )?lựa chọn", low) and not re.search(r"phần\s*(?:ii|iii|iv)", low):
            sec = "mcq"
            i += 1
            continue
        if re.search(r"phần\s*ii\b|đúng[\s\-–]*sai", low):
            sec = "tf"
            i += 1
            continue
        if re.search(r"phần\s*iii\b|trả lời ngắn", low):
            sec = "short"
            i += 1
            continue
        if re.search(r"phần\s*iv\b|tự luận", low):
            sec = "essay"
            i += 1
            continue

        # Pipe table rows: | Câu | 1 | 2 | ... / | Chọn | A | B | ...
        if "|" in ln and i + 1 < len(lines) and "|" in lines[i + 1]:
            r1 = [c.strip() for c in ln.split("|") if c.strip()]
            r2 = [c.strip() for c in lines[i + 1].split("|") if c.strip()]
            if r1 and re.search(r"câu", r1[0], re.I):
                for col_idx in range(1, min(len(r1), len(r2))):
                    nm = re.match(r"(\d+)", r1[col_idx])
                    if nm:
                        _assign_cell(int(nm.group(1)), r2[col_idx])
                i += 2
                continue

        # Space/tab-separated iExam table rows: "Câu 1 2 3 ..." / "Đáp án C B A ..."
        if re.match(r"^Câu\s+\d+(?:\s+\d+)+$", ln, re.I) and i + 1 < len(lines):
            nums = [int(x) for x in re.findall(r"\d+", ln)]
            val_line = re.sub(r"^(?:Đáp\s*án|Chọn|Trả\s*lời|Kết\s*quả)\s*[:\|]?\s*", "", lines[i + 1], flags=re.I).strip()
            vals = [c.strip() for c in val_line.split("|") if c.strip()] if "|" in val_line else val_line.split()
            if nums and vals:
                for col_idx in range(min(len(nums), len(vals))):
                    _assign_cell(nums[col_idx], vals[col_idx])
                i += 2
                continue

        # Inline TF: "Câu 1: Đ S Đ S" or "1. Đ - S - Đ - S" or "1a-Đ 1b-S 1c-Đ 1d-S"
        m_tf_seq = re.match(r"^(?:Câu\s*)?(\d+)\s*[:\.\-\)]\s*([ĐSđsDd])[\s,\-\/;]*([ĐSđsDd])[\s,\-\/;]*([ĐSđsDd])[\s,\-\/;]*([ĐSđsDd])\b", ln)
        if m_tf_seq and sec in ("auto", "tf"):
            qnum = int(m_tf_seq.group(1))
            tf_map[qnum] = [m_tf_seq.group(k).upper() in ("Đ", "D") for k in range(2, 6)]
            i += 1
            continue

        m_tf_pairs = list(re.finditer(r"(?:Câu\s*)?(\d+)\s*([a-d])\s*[-–:\)\.]\s*(đúng|sai|đ|s|d)\b", ln, re.I))
        if m_tf_pairs and sec in ("auto", "tf"):
            for pm in m_tf_pairs:
                qnum = int(pm.group(1))
                pos = ord(pm.group(2).lower()) - ord("a")
                if 0 <= pos < 4:
                    tf_map.setdefault(qnum, [True, True, False, False])[pos] = pm.group(3).lower() in ("đúng", "đ", "d")
            i += 1
            continue

        # Short answer line inside section III: "Câu 1: 12,5" or "1. -3"
        if sec == "short":
            for sm in re.finditer(r"(?:Câu\s*)?(\d+)\s*[:\.\-\)]\s*(-?\d+(?:[.,/]\d+)?)", ln, re.I):
                short_map.setdefault(int(sm.group(1)), sm.group(2))
            i += 1
            continue

        # MCQ pairs: "1.A 2.B 3.C" or "Câu 1: A"
        if sec in ("auto", "mcq"):
            for pm in re.finditer(r"(?:Câu\s*)?(\d+)\s*[\.\:\-\)]\s*([A-D])\b", ln, re.I):
                mcq_map.setdefault(int(pm.group(1)), pm.group(2).upper())

        i += 1

    return mcq_map, tf_map, short_map


def classify_level(text: str, qtype: str, hint: str) -> str:
    if hint:
        return hint
    t = text.lower()
    if re.search(r"thực tế|lợi nhuận|chi phí|tối đa|tối thiểu|nhiều nhất|ít nhất|chứng minh|tối ưu|lập phương trình|giải bài toán|một xưởng|một tàu|đo đạc", t):
        return "vd"
    if re.search(r"nào sau đây|phát biểu nào|mệnh đề nào|công thức nào|khái niệm|định nghĩa|là gì|kí hiệu nào", t) and len(t) < 220:
        return "biet"
    if qtype == "essay":
        return "vd"
    if qtype == "short":
        return "vd" if len(t) > 180 else "hieu"
    return "hieu" if len(t) > 150 else "biet"


def parse_plain_text_exam(raw: str) -> list[dict[str, Any]]:
    main_text = raw
    top_mcq: dict[int, str] = {}
    top_tf: dict[int, list[bool]] = {}
    top_short: dict[int, str] = {}

    # 1) Top-of-document answer key tables (iExam "ĐÁP ÁN VÀ LỜI GIẢI")
    m_first_q = re.search(r"(?:^|\n)\s*(?:Câu|Bài)\s+\d+\s*[\.\:\)]\s+\S", raw, re.I)
    if m_first_q and m_first_q.start() > 0:
        prefix = raw[:m_first_q.start()]
        if re.search(r"(?:ĐÁP\s*ÁN|BẢNG\s*ĐÁP\s*ÁN)", prefix, re.I) and re.search(r"(?:^|\n)\s*Câu\s+(?:\|\s*)?\d+", prefix, re.I | re.M):
            top_mcq, top_tf, top_short = parse_answer_table_section(prefix)
            sec_matches = list(re.finditer(r"(?:^|\n)\s*PHẦN\s*(?:I|II|III|IV)\b[^\n]*", prefix, re.I))
            if sec_matches:
                main_text = raw[sec_matches[-1].start():]
            else:
                main_text = raw[m_first_q.start():]

    # 2) Bottom-of-document answer key tables
    ans_text = ""
    m_split = re.search(
        r"\n\s*(?:BẢNG ĐÁP ÁN|HƯỚNG DẪN CHẤM|ĐÁP ÁN(?:\s+(?:VÀ|&)\s+HƯỚNG DẪN CHẤM|\s+CHI TIẾT|\s+TRẮC NGHIỆM|\s+THAM KHẢO)?)\s*(?:\n|$)",
        main_text,
    )
    if m_split and m_split.start() > len(main_text) * 0.35:
        ans_text = main_text[m_split.start():]
        main_text = main_text[:m_split.start()]

    bot_mcq, bot_tf, bot_short = parse_answer_table_section(ans_text)
    mcq_map = {**top_mcq, **bot_mcq}
    tf_map = {**top_tf, **bot_tf}
    short_map = {**top_short, **bot_short}

    blocks: list[dict[str, Any]] = []
    cur: dict[str, Any] | None = None
    cur_sec = "auto"

    for raw_line in main_text.splitlines():
        line = raw_line.strip()
        if not line or is_page_footer_line(line):
            continue
        if re.match(r"^[-–]{3,}\s*hết\s*[-–]{3,}$", line, re.I):
            break

        low = line.lower()
        if re.search(r"phần\s*i\b|trắc nghiệm nhiều (?:phương án )?lựa chọn", low) and not re.search(r"phần\s*(?:ii|iii|iv)", low):
            cur_sec = "mcq"
            continue
        if re.search(r"phần\s*ii\b|trắc nghiệm đúng[\s\-–]*sai", low):
            cur_sec = "tf"
            continue
        if re.search(r"phần\s*iii\b|trả lời ngắn", low):
            cur_sec = "short"
            continue
        if re.search(r"phần\s*iv\b|tự luận", low):
            cur_sec = "essay"
            continue

        m_q = re.match(r"^(?:Câu|Bài)\s+(\d+)\s*[\.\:\)]\s*(.*)$", line, re.I)
        if m_q:
            if cur:
                blocks.append(cur)
            cur = {"num": int(m_q.group(1)), "sec": cur_sec, "lines": [m_q.group(2)] if m_q.group(2) else []}
        elif cur is not None:
            cur["lines"].append(line)
    if cur:
        blocks.append(cur)

    results: list[dict[str, Any]] = []
    mcq_counter = 0
    tf_counter = 0
    short_counter = 0

    for b in blocks:
        full = "\n".join(b["lines"]).strip()
        if not full:
            continue
        level_hint = ""
        m_lv = re.match(r"^\s*\[(NB|TH|VDT|VDC|VD|Biết|Hiểu|Vận dụng)\]\s*", full, re.I)
        if m_lv:
            tok = m_lv.group(1).upper()
            level_hint = "biet" if tok in ("NB", "BIẾT") else ("hieu" if tok in ("TH", "HIỂU") else "vd")
            full = full[m_lv.end():].strip()

        marked_ans = ""

        def _repl_mcq(m: re.Match[str]) -> str:
            nonlocal marked_ans
            marked_ans = m.group(1)
            return m.group(1)

        cleaned = re.sub(r"\[\*([A-D])\]", _repl_mcq, full)

        marked_tf: set[str] = set()

        def _repl_tf(m: re.Match[str]) -> str:
            marked_tf.add(m.group(1).lower())
            return f"{m.group(1).lower()})"

        cleaned = re.sub(r"\[\*([a-d])\)\]", _repl_tf, cleaned)

        body = cleaned
        solution = ""
        m_lg = re.search(r"\n\s*(?:Lời giải|Hướng dẫn giải)\s*[:\.]?", cleaned, re.I)
        if m_lg:
            body = cleaned[:m_lg.start()].strip()
            solution = re.sub(r"^\s*(?:Lời giải|Hướng dẫn giải)\s*[:\.]?\s*", "", cleaned[m_lg.start():], flags=re.I).strip()

        inline_mcq = ""
        m_am = re.search(r"(?:^|\n)\s*(?:Đáp án|Chọn)\s*[:\.]?\s*([A-D])\s*$", body, re.I | re.M)
        if m_am:
            inline_mcq = m_am.group(1).upper()
            body = body.replace(m_am.group(0), "").strip()

        inline_tf = None
        m_atf = re.search(r"(?:^|\n)\s*(?:Đáp án|Kết quả)\s*[:\.]?\s*([ĐSđsDd][\s,\-\/;]+[ĐSđsDd][\s,\-\/;]+[ĐSđsDd][\s,\-\/;]+[ĐSđsDd])\s*$", body, re.I | re.M)
        if m_atf:
            inline_tf = [ch.upper() in ("Đ", "D") for ch in re.findall(r"[ĐSđsDd]", m_atf.group(1))[:4]]
            body = body.replace(m_atf.group(0), "").strip()

        # MCQ A. B. C. D.
        opt_matches = []
        for om in re.finditer(r"(^|\n|\s|[\.\?\!\)\”\’\;\:\$\|])(\*?)([A-D])\s*[\.\)]\s*", body):
            at_start = om.start() == 0 or om.group(1) == "\n"
            opt_matches.append({
                "letter": om.group(3),
                "star": om.group(2) == "*",
                "idx": om.start() + len(om.group(1)),
                "end": om.end(),
                "at_start": at_start,
            })

        best4 = []
        a_cands = [m for m in opt_matches if m["letter"] == "A"]
        for m_a in reversed(a_cands):
            b_cands = [m for m in opt_matches if m["letter"] == "B" and m["idx"] > m_a["idx"]]
            m_b = next((m for m in b_cands if m["at_start"]), b_cands[0] if b_cands else None)
            if not m_b:
                continue
            c_cands = [m for m in opt_matches if m["letter"] == "C" and m["idx"] > m_b["idx"]]
            m_c = next((m for m in c_cands if m["at_start"]), c_cands[0] if c_cands else None)
            if not m_c:
                continue
            d_cands = [m for m in opt_matches if m["letter"] == "D" and m["idx"] > m_c["idx"]]
            m_d = next((m for m in d_cands if m["at_start"]), d_cands[0] if d_cands else None)
            if m_d:
                best4 = [m_a, m_b, m_c, m_d]
                break

        if len(best4) == 4 and b["sec"] in ("mcq", "auto"):
            mcq_counter += 1
            star_item = next((x for x in best4 if x["star"]), None)
            if star_item and not marked_ans:
                marked_ans = star_item["letter"]
            sol_mcq = ""
            if not marked_ans and not inline_mcq and solution:
                sm = re.search(r"(?:^|\n|\s)\s*(?:Chọn(?:\s+đáp\s+án)?|Đáp án(?:\s+đúng)?)\s*[:\.]?\s*([A-D])\b", solution, re.I)
                if sm:
                    sol_mcq = sm.group(1).upper()
            clean_opt = lambda s: re.sub(r"^\|+|\|+$", "", s).strip()
            stem = body[:best4[0]["idx"]].strip()
            opts = [
                clean_opt(body[best4[0]["end"]:best4[1]["idx"]]),
                clean_opt(body[best4[1]["end"]:best4[2]["idx"]]),
                clean_opt(body[best4[2]["end"]:best4[3]["idx"]]),
                clean_opt(body[best4[3]["end"]:]),
            ]
            ans = marked_ans or inline_mcq or sol_mcq or mcq_map.get(b["num"]) or mcq_map.get(mcq_counter) or "A"
            if stem:
                results.append({
                    "type": "mcq",
                    "level": classify_level(stem, "mcq", level_hint),
                    "content": stem,
                    "options": opts,
                    "answer": ans,
                    "solution": solution,
                })
            continue

        # True / False a) b) c) d)
        tf_matches = list(re.finditer(r"(?:^|\n)\s*([a-d])\s*[\)\.]\s+([\s\S]*?)(?=(?:\n\s*[a-d]\s*[\)\.]\s+)|$)", body, re.I))
        if b["sec"] == "tf" or (
            b["sec"] != "essay"
            and len(tf_matches) >= 4
            and (
                re.search(r"đúng[\s\/\-–]*sai|mệnh đề sau|khẳng định sau", body, re.I)
                or any(
                    re.match(r"^\s*[\[\(]\s*(?:Đúng|Sai|Đ|S)\s*[\]\)]", m.group(2), re.I)
                    or re.search(r"\s*[\[\(]\s*(?:Đúng|Sai|Đ|S)\s*[\]\)]\s*\.?\s*$", m.group(2), re.I)
                    for m in tf_matches
                )
            )
        ):
            tf_counter += 1
            first_idx = tf_matches[0].start() if tf_matches else len(body)
            stem = body[:first_idx].strip() or body
            lookup_tf = tf_map.get(b["num"]) or tf_map.get(tf_counter)
            tf_items = []
            for k in range(4):
                ch = "abcd"[k]
                txt = tf_matches[k].group(2).strip() if k < len(tf_matches) else f"Ý {ch})"
                if marked_tf:
                    is_corr = ch in marked_tf
                elif inline_tf:
                    is_corr = inline_tf[k]
                elif lookup_tf:
                    is_corr = lookup_tf[k]
                else:
                    is_corr = k < 2
                m_tag = re.match(r"^\s*[\[\(]\s*(Đúng|Sai|Đ|S)\s*[\]\)]\s*", txt, re.I)
                if m_tag:
                    is_corr = m_tag.group(1).lower() in ("đúng", "đ")
                    txt = txt[m_tag.end():].strip()
                m_trail = re.search(r"\s*[\[\(]\s*(Đúng|Sai|Đ|S)\s*[\]\)]\s*\.?\s*$", txt, re.I)
                if m_trail:
                    is_corr = m_trail.group(1).lower() in ("đúng", "đ")
                    txt = txt[:m_trail.start()].strip()
                tf_items.append({
                    "text": txt,
                    "correct": bool(is_corr),
                    "level": ["biet", "hieu", "hieu", "vd"][k],
                })
            results.append({
                "type": "tf",
                "level": classify_level(stem, "tf", level_hint),
                "content": stem,
                "tfItems": tf_items,
                "solution": solution,
            })
            continue

        # Short answer
        m_sa = re.search(r"(?:^|\n)\s*(?:Đáp số|Đáp án|Kết quả)\s*[:\.]?\s*([^\n]+)", body, re.I)
        if b["sec"] == "short" or (m_sa and b["sec"] != "essay"):
            short_counter += 1
            ans = m_sa.group(1).strip().strip("$").rstrip(".").strip() if m_sa else ""
            if not ans and solution:
                sol_matches = list(re.finditer(r"(?:^|\n)\s*(?:Đáp số|Đáp án|Kết quả)\s*[:\.]?\s*([^\n]+)", solution, re.I))
                if sol_matches:
                    ans = sol_matches[-1].group(1).strip().strip("$").rstrip(".").strip()
            if not ans:
                ans = short_map.get(b["num"]) or short_map.get(short_counter) or ""
            stem = body.replace(m_sa.group(0), "").strip() if m_sa else body
            results.append({
                "type": "short",
                "level": classify_level(stem, "short", level_hint),
                "content": stem,
                "answer": ans,
                "solution": solution,
            })
            continue

        # Essay
        qtype = "essay" if (b["sec"] == "essay" or len(body) > 260 or re.search(r"(?:^|\n)\s*a\)", body, re.I)) else "short"
        results.append({
            "type": qtype,
            "level": classify_level(body, qtype, level_hint),
            "content": body,
            "answer": "" if qtype == "short" else None,
            "solution": solution,
        })

    return results


def _strip_tf_tags(text: str) -> tuple[str, bool | None]:
    txt = re.sub(r"^\s*[a-d][\.\)\:]\s+", "", str(text or "").strip(), flags=re.I)
    inferred: bool | None = None
    m_lead = re.match(r"^\s*[\(\[]\s*(Đúng|Sai|Đ|S)\s*[\)\]]\s*", txt, re.I)
    if m_lead:
        inferred = m_lead.group(1).lower() in ("đúng", "đ")
        txt = txt[m_lead.end():].strip()
    m_trail = re.search(r"\s*[\(\[]\s*(Đúng|Sai|Đ|S)\s*[\)\]]\s*\.?\s*$", txt, re.I)
    if m_trail:
        inferred = m_trail.group(1).lower() in ("đúng", "đ")
        txt = txt[:m_trail.start()].strip()
    return txt, inferred


def extract_questions_via_gemini_pdf(path: Path, subject: str, grade: int) -> list[dict[str, Any]]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print(
            f"  NOTICE: {path.name} is an image-only PDF (e.g. exported from iExam) with no text layer. "
            "Add repository secret GEMINI_API_KEY in GitHub Settings -> Secrets and variables -> Actions "
            "to enable automatic Gemini Vision OCR, or upload it via Tab 6 on the web app.",
            file=sys.stderr,
        )
        return []

    pdf_b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    prompt = f"""Bạn là chuyên gia khảo thí Việt Nam (môn {subject}, lớp {grade}, chương trình GDPT 2018 sách Kết nối tri thức).
Hãy đọc toàn bộ tệp PDF đề kiểm tra (bao gồm cả PDF iExam "Tổng hợp / Đáp án và Lời giải" dạng ảnh nguyên trang), tách TẤT CẢ câu hỏi theo 4 dạng thức chuẩn CV 7991 và trả về DUY NHẤT một mảng JSON hợp lệ.

QUY TẮC:
1. Bỏ qua tiêu đề trang, chân trang ("iExam · iexam.vn", số trang...) và dòng "HẾT".
   - Nếu đầu trang 1 có bảng tóm tắt "ĐÁP ÁN VÀ LỜI GIẢI" / "BẢNG ĐÁP ÁN", CHỈ dùng để đối chiếu đáp án, TUYỆT ĐỐI KHÔNG xuất bảng đáp án thành câu hỏi.
2. Ghép nối liền các câu hỏi hoặc phần "Lời giải:" bị ngắt qua 2 trang.
3. Đáp án:
   - "mcq": kiểm tra phương án tô đỏ / dấu "*" / bảng đáp án / Lời giải. Không lặp lại tiền tố "A.", "B.", "C.", "D." trong "options".
   - "tf": đủ 4 ý a), b), c), d) với "correct": true/false theo nhãn "(Đúng)"/"(Sai)", màu đỏ, bảng đáp án (SSSĐ, ĐSĐS...) hoặc Lời giải. PHẢI xóa "(Đúng)", "(Sai)", "[Đ]", "[S]" khỏi "tfItems[i].text" (giữ lại ngoặc toán học hoặc yêu cầu làm tròn).
   - "short": "answer" là đáp số ngắn (giữ dấu phẩy thập phân tiếng Việt nếu có, ví dụ "1,79").
   - "essay": giữ nguyên các câu "PHẦN IV. Tự luận" ở dạng "essay" kể cả khi có ý a), b); kèm mảng "rubric" hợp lí.
4. Viết công thức toán bằng LaTeX chuẩn SGK bọc trong $...$ (trong JSON escape dấu \\\\ đầy đủ). Không dùng \\(...\\) hay \\[...\\].
5. Cấu trúc mỗi phần tử JSON:
{{
  "type": "mcq|tf|short|essay",
  "chapterId": "",
  "unitId": "",
  "level": "biet|hieu|vd",
  "competency": "",
  "content": "...",
  "options": ["...", "...", "...", "..."],
  "answer": "A|B|C|D hoặc đáp số ngắn",
  "tfItems": [{{"text": "...", "correct": true, "level": "biet|hieu|vd"}}],
  "rubric": [{{"step": "...", "point": 0.5}}],
  "solution": "..."
}}"""

    payload = {
        "contents": [{
            "role": "user",
            "parts": [
                {"text": prompt},
                {"inlineData": {"mimeType": "application/pdf", "data": pdf_b64}},
            ],
        }],
        "generationConfig": {
            "temperature": 0.2,
            "maxOutputTokens": 65536,
            "responseMimeType": "application/json",
        },
    }
    body_bytes = json.dumps(payload).encode("utf-8")

    raw_candidates = [
        os.environ.get("GEMINI_MODEL", "").strip(),
        "gemini-2.5-flash",
        "gemini-flash-latest",
        "gemini-2.5-flash-lite",
        "gemini-flash-lite-latest",
    ]
    models: list[str] = []
    for m in raw_candidates:
        if m and m not in models:
            models.append(m)

    raw_resp_text = ""
    last_err = ""
    for mdl in models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{mdl}:generateContent?key={api_key}"
        req = urllib.request.Request(
            url,
            data=body_bytes,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            cands = data.get("candidates") or []
            if cands:
                parts = (cands[0].get("content") or {}).get("parts") or []
                raw_resp_text = "".join(str(p.get("text") or "") for p in parts).strip()
            if raw_resp_text:
                print(f"  -> Gemini Vision OCR succeeded with model {mdl}")
                break
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="replace")[:240]
            last_err = f"HTTP {exc.code} ({mdl}): {err_body}"
            if exc.code == 404:
                continue
            print(f"  WARN: {last_err}", file=sys.stderr)
            if exc.code in (400, 401, 403):
                break
        except Exception as exc:
            last_err = f"{mdl}: {exc}"
            print(f"  WARN: Gemini request failed ({last_err})", file=sys.stderr)

    if not raw_resp_text:
        if last_err:
            print(f"  ERROR: Gemini Vision OCR failed for {path.name}: {last_err}", file=sys.stderr)
        return []

    cleaned_json = raw_resp_text
    if cleaned_json.startswith("```"):
        cleaned_json = re.sub(r"^```(?:json)?\s*", "", cleaned_json, flags=re.I)
        cleaned_json = re.sub(r"\s*```$", "", cleaned_json).strip()
    try:
        arr = json.loads(cleaned_json)
    except json.JSONDecodeError as exc:
        print(f"  ERROR: Failed to parse Gemini JSON for {path.name}: {exc}", file=sys.stderr)
        return []
    if not isinstance(arr, list):
        return []

    out: list[dict[str, Any]] = []
    for raw_item in arr:
        if not isinstance(raw_item, dict):
            continue
        qtype = str(raw_item.get("type") or "").strip().lower()
        content = str(raw_item.get("content") or "").strip()
        if qtype not in ("mcq", "tf", "short", "essay") or not content:
            continue
        level = str(raw_item.get("level") or "hieu").strip().lower()
        if level not in ("biet", "hieu", "vd"):
            level = classify_level(content, qtype, "")
        rec: dict[str, Any] = {
            "type": qtype,
            "chapterId": str(raw_item.get("chapterId") or "").strip()[:80],
            "unitId": str(raw_item.get("unitId") or "").strip()[:80],
            "level": level,
            "competency": str(raw_item.get("competency") or "").strip()[:30],
            "content": content,
            "solution": str(raw_item.get("solution") or "").strip(),
        }
        if qtype == "mcq":
            opts_raw = raw_item.get("options") if isinstance(raw_item.get("options"), list) else []
            opts = [re.sub(r"^\s*(?:\*\s*)?[A-D][\.\)\:]\s+", "", str(o or "").strip(), flags=re.I) for o in opts_raw[:4]]
            while len(opts) < 4:
                opts.append("")
            ans = re.sub(r"^([A-D]).*$", r"\1", str(raw_item.get("answer") or "A").strip().upper())
            rec["options"] = opts
            rec["answer"] = ans if ans in ("A", "B", "C", "D") else "A"
        elif qtype == "tf":
            tf_raw = raw_item.get("tfItems") if isinstance(raw_item.get("tfItems"), list) else []
            tf_items = []
            for k in range(4):
                src = tf_raw[k] if k < len(tf_raw) and isinstance(tf_raw[k], dict) else {}
                clean_txt, inferred = _strip_tf_tags(str(src.get("text") or f"Ý {'abcd'[k]})"))
                corr = src.get("correct")
                if not isinstance(corr, bool):
                    corr = inferred if inferred is not None else (k < 2)
                lv_k = str(src.get("level") or ["biet", "hieu", "hieu", "vd"][k]).strip().lower()
                if lv_k not in ("biet", "hieu", "vd"):
                    lv_k = ["biet", "hieu", "hieu", "vd"][k]
                tf_items.append({"text": clean_txt, "correct": bool(corr), "level": lv_k})
            rec["tfItems"] = tf_items
        elif qtype == "short":
            rec["answer"] = str(raw_item.get("answer") or "").strip()
        elif qtype == "essay":
            rub_raw = raw_item.get("rubric") if isinstance(raw_item.get("rubric"), list) else []
            rub = []
            for r_item in rub_raw[:10]:
                if not isinstance(r_item, dict):
                    continue
                step = str(r_item.get("step") or "").strip()[:2000]
                if not step:
                    continue
                try:
                    pt = float(r_item.get("point", 0))
                except (TypeError, ValueError):
                    pt = 0.0
                pt = max(0.0, min(10.0, pt))
                rub.append({"step": step, "point": pt})
            if rub:
                rec["rubric"] = rub
        out.append(rec)
    return out


def parse_file(path: Path) -> tuple[str, int, list[dict[str, Any]]]:
    meta_title = ""
    if path.suffix.lower() == ".pdf":
        raw_text, meta = extract_pdf_with_meta(path)
        meta_title = meta.get("title", "")
    else:
        raw_text = extract_text(path)

    subject, grade = detect_subject_grade(raw_text, path.name, extra_meta=meta_title)
    if path.suffix.lower() == ".pdf" and len(raw_text.strip()) < 40:
        parsed = extract_questions_via_gemini_pdf(path, subject, grade)
        return subject, grade, parsed

    if not raw_text.strip():
        return subject, grade, []
    if re.search(r"\\begin\{(ex|bt)\}", raw_text):
        parsed = parse_latex_ex_test(raw_text)
    else:
        parsed = parse_plain_text_exam(raw_text)
    return subject, grade, parsed


def bump_version(old_version: str) -> str:
    today = dt.datetime.now(dt.timezone.utc).strftime("%Y.%m.%d")
    if old_version.startswith(today + "."):
        try:
            seq = int(old_version.split(".")[-1]) + 1
            return f"{today}.{seq}"
        except ValueError:
            pass
    return f"{today}.1"


def main() -> int:
    INCOMING_DIR.mkdir(parents=True, exist_ok=True)
    BANK_PATH.parent.mkdir(parents=True, exist_ok=True)

    if BANK_PATH.exists():
        bank = json.loads(BANK_PATH.read_text(encoding="utf-8"))
    else:
        bank = {"version": "2026.12.26.1", "updatedAt": "", "source": "built-in-ptdtnt", "questions": []}

    questions: list[dict[str, Any]] = bank.get("questions", [])
    existing_hashes = set()
    existing_ids = set()
    for q in questions:
        h = q.get("contentHash") or compute_content_hash(q.get("subject", "math"), int(q.get("grade", 12)), q.get("type", "mcq"), q.get("content", ""))
        q["contentHash"] = h
        existing_hashes.add(h)
        if q.get("id"):
            existing_ids.add(q["id"])

    files = sorted(p for p in INCOMING_DIR.rglob("*") if p.is_file() and p.suffix.lower() in SUPPORTED_EXTS)
    total_added = 0
    total_skipped = 0

    for fp in files:
        print(f"Processing {fp.relative_to(ROOT_DIR)}...")
        try:
            subject, grade, items = parse_file(fp)
        except Exception as exc:
            print(f"  ERROR: {exc}", file=sys.stderr)
            continue

        file_added = 0
        file_skipped = 0
        for item in items:
            content = str(item.get("content") or "").strip()
            qtype = item.get("type", "mcq")
            if not content or qtype not in ("mcq", "tf", "short", "essay"):
                continue
            h = compute_content_hash(subject, grade, qtype, content)
            if h in existing_hashes:
                file_skipped += 1
                continue
            existing_hashes.add(h)
            qid = f"seed_{h[:12]}"
            while qid in existing_ids:
                qid += "x"
            existing_ids.add(qid)

            rec: dict[str, Any] = {
                "id": qid,
                "contentHash": h,
                "subject": subject,
                "grade": grade,
                "chapterId": str(item.get("chapterId") or "").strip()[:80],
                "unitId": str(item.get("unitId") or "").strip()[:80],
                "type": qtype,
                "level": item.get("level") or "hieu",
                "competency": str(item.get("competency") or "").strip()[:30] or DEFAULT_COMP_MAP.get(subject, "TD"),
                "content": content,
                "solution": str(item.get("solution") or "").strip(),
                "sourceFile": fp.name,
            }
            if qtype == "mcq":
                rec["options"] = (item.get("options") or ["", "", "", ""])[:4]
                rec["answer"] = str(item.get("answer") or "A").upper()
            elif qtype == "tf":
                rec["tfItems"] = (item.get("tfItems") or [])[:4]
            elif qtype == "short":
                rec["answer"] = str(item.get("answer") or "").strip()
            elif qtype == "essay" and isinstance(item.get("rubric"), list) and item["rubric"]:
                rec["rubric"] = item["rubric"][:10]

            questions.append(rec)
            file_added += 1

        total_added += file_added
        total_skipped += file_skipped
        print(f"  -> subject={subject}, grade={grade}, parsed={len(items)}, added={file_added}, skipped={file_skipped}")

    if total_added > 0:
        bank["version"] = bump_version(str(bank.get("version", "")))
        bank["updatedAt"] = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        bank["questions"] = questions
        BANK_PATH.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Updated {BANK_PATH.relative_to(ROOT_DIR)}: +{total_added} added, {total_skipped} duplicates skipped, total={len(questions)}.")
    else:
        print(f"No new questions added ({total_skipped} duplicates skipped, total={len(questions)}).")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
