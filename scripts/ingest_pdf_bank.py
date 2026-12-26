#!/usr/bin/env python3
"""
Tu dong doc cac tep PDF / DOCX / TEX / TXT trong thu muc incoming-pdfs/
va cap nhat (gop, chong trung lap) vao data/shared-bank.json.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
import sys
import unicodedata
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
    return False


def detect_subject_grade(text: str, filename: str) -> tuple[str, int]:
    head_lines = "\n".join(str(text or "").splitlines()[:30])
    combined = f"{filename}\n{head_lines}"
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


def extract_text_from_pdf(path: Path) -> str:
    try:
        from pypdf import PdfReader
    except ImportError:
        try:
            from PyPDF2 import PdfReader  # type: ignore
        except ImportError as exc:
            raise RuntimeError("Missing PDF library. Install with: pip install pypdf") from exc

    reader = PdfReader(str(path))
    pages = []
    for page in reader.pages:
        txt = page.extract_text() or ""
        lines = [ln.strip() for ln in txt.splitlines() if ln.strip() and not is_page_footer_line(ln)]
        pages.append("\n".join(lines))
    return "\n".join(pages).strip()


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

    # Track current section inside answer key
    sec = "auto"
    lines = [ln.strip() for ln in ans_text.splitlines() if ln.strip()]
    for i, ln in enumerate(lines):
        low = ln.lower()
        if re.search(r"phần\s*i\b|nhiều (?:phương án )?lựa chọn", low) and not re.search(r"phần\s*(?:ii|iii|iv)", low):
            sec = "mcq"
            continue
        if re.search(r"phần\s*ii\b|đúng[\s\-–]*sai", low):
            sec = "tf"
            continue
        if re.search(r"phần\s*iii\b|trả lời ngắn", low):
            sec = "short"
            continue
        if re.search(r"phần\s*iv\b|tự luận", low):
            sec = "essay"
            continue

        # Pipe table rows: | Câu | 1 | 2 | ... / | Chọn | A | B | ...
        if "|" in ln and i + 1 < len(lines) and "|" in lines[i + 1]:
            r1 = [c.strip() for c in ln.split("|") if c.strip()]
            r2 = [c.strip() for c in lines[i + 1].split("|") if c.strip()]
            if r1 and re.search(r"câu", r1[0], re.I):
                for idx in range(1, min(len(r1), len(r2))):
                    nm = re.match(r"(\d+)", r1[idx])
                    if not nm:
                        continue
                    qnum = int(nm.group(1))
                    val = r2[idx].strip()
                    if re.match(r"^[A-Da-d]$", val) and sec in ("auto", "mcq"):
                        mcq_map.setdefault(qnum, val.upper())
                    elif re.match(r"^[ĐSĐđsDd]{4}$", re.sub(r"[\s,\-\/;]+", "", val)) and sec in ("auto", "tf"):
                        chars = re.findall(r"[ĐSđsDd]", val)[:4]
                        tf_map.setdefault(qnum, [c.upper() in ("Đ", "D") for c in chars])
                    elif sec == "short" and val:
                        short_map.setdefault(qnum, val)

        # Inline TF: "Câu 1: Đ S Đ S" or "1. Đ - S - Đ - S" or "1a-Đ 1b-S 1c-Đ 1d-S"
        m_tf_seq = re.match(r"^(?:Câu\s*)?(\d+)\s*[:\.\-\)]\s*([ĐSđsDd])[\s,\-\/;]*([ĐSđsDd])[\s,\-\/;]*([ĐSđsDd])[\s,\-\/;]*([ĐSđsDd])\b", ln)
        if m_tf_seq and sec in ("auto", "tf"):
            qnum = int(m_tf_seq.group(1))
            tf_map[qnum] = [m_tf_seq.group(k).upper() in ("Đ", "D") for k in range(2, 6)]
            continue

        m_tf_pairs = list(re.finditer(r"(?:Câu\s*)?(\d+)\s*([a-d])\s*[-–:\)\.]\s*(đúng|sai|đ|s|d)\b", ln, re.I))
        if m_tf_pairs and sec in ("auto", "tf"):
            for pm in m_tf_pairs:
                qnum = int(pm.group(1))
                pos = ord(pm.group(2).lower()) - ord("a")
                if 0 <= pos < 4:
                    tf_map.setdefault(qnum, [True, True, False, False])[pos] = pm.group(3).lower() in ("đúng", "đ", "d")
            continue

        # Short answer line inside section III: "Câu 1: 12,5" or "1. -3"
        if sec == "short":
            for sm in re.finditer(r"(?:Câu\s*)?(\d+)\s*[:\.\-\)]\s*(-?\d+(?:[.,/]\d+)?)", ln, re.I):
                short_map.setdefault(int(sm.group(1)), sm.group(2))
            continue

        # MCQ pairs: "1.A 2.B 3.C" or "Câu 1: A"
        if sec in ("auto", "mcq"):
            for pm in re.finditer(r"(?:Câu\s*)?(\d+)\s*[\.\:\-\)]\s*([A-D])\b", ln, re.I):
                mcq_map.setdefault(int(pm.group(1)), pm.group(2).upper())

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
    ans_text = ""
    m_split = re.search(
        r"\n\s*(?:BẢNG ĐÁP ÁN|HƯỚNG DẪN CHẤM|ĐÁP ÁN(?:\s+(?:VÀ|&)\s+HƯỚNG DẪN CHẤM|\s+CHI TIẾT|\s+TRẮC NGHIỆM|\s+THAM KHẢO)?)\s*(?:\n|$)",
        raw,
    )
    if m_split and m_split.start() > len(raw) * 0.35:
        main_text = raw[:m_split.start()]
        ans_text = raw[m_split.start():]

    mcq_map, tf_map, short_map = parse_answer_table_section(ans_text)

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
            len(tf_matches) >= 4
            and (
                re.search(r"đúng[\s\/\-–]*sai|mệnh đề sau|khẳng định sau", body, re.I)
                or any(re.match(r"^\s*[\[\(]\s*(?:Đúng|Sai|Đ|S)\s*[\]\)]", m.group(2), re.I) for m in tf_matches)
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


def parse_file(path: Path) -> tuple[str, int, list[dict[str, Any]]]:
    raw_text = extract_text(path)
    if not raw_text.strip():
        return "math", 12, []
    subject, grade = detect_subject_grade(raw_text, path.name)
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
                "chapterId": "",
                "unitId": "",
                "type": qtype,
                "level": item.get("level") or "hieu",
                "competency": DEFAULT_COMP_MAP.get(subject, "TD"),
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
