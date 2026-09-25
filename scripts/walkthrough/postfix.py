#!/usr/bin/env python3
"""SCP-5000 攻略 docx 后处理：
1. 移除封面节残留的空 <w:pgNumType/>
2. 按节顺序为页脚 PAGE 域补充格式开关（罗马 / arabic），WPS 兼容
"""
import re
import sys
import zipfile
import shutil
import os

DOCX = sys.argv[1] if len(sys.argv) > 1 else "download/SCP-5000完全通关攻略.docx"

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"

tmp = DOCX + ".tmp"
shutil.copy(DOCX, tmp)

with zipfile.ZipFile(tmp, "r") as zin:
    names = zin.namelist()
    data = {n: zin.read(n) for n in names}

doc_xml = data["word/document.xml"].decode("utf-8")

# 1. 移除空 pgNumType（docx-js 对未设置页码的节会输出空元素，干扰 WPS）
doc_xml, n_removed = re.subn(r"<w:pgNumType/>", "", doc_xml)

# 2. 按文档节顺序找 footerReference 与 pgNumType fmt 的对应关系
#    节顺序：封面（无页码）→ 目录（upperRoman）→ 正文（decimal）
sect_blocks = re.findall(r"<w:sectPr[^>]*>.*?</w:sectPr>", doc_xml, flags=re.S)
rels_xml = data["word/_rels/document.xml.rels"].decode("utf-8")

rid_to_target = dict(re.findall(r'<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"', rels_xml))

footer_fmt = {}  # footerN.xml -> "ROMAN" | "arabic"
for blk in sect_blocks:
    m_fmt = re.search(r'<w:pgNumType[^>]*w:fmt="([^"]+)"', blk)
    if not m_fmt:
        continue
    fmt = m_fmt.group(1)
    switch = "ROMAN" if "oman" in fmt or "ROMAN" in fmt.upper() else "arabic"
    for rid in re.findall(r'<w:footerReference[^>]*r:id="([^"]+)"', blk):
        target = rid_to_target.get(rid, "")
        fname = "word/" + target.lstrip("/") if not target.startswith("word/") else target
        footer_fmt[fname] = switch

patched = []
for fname, switch in footer_fmt.items():
    if fname not in data:
        continue
    xml = data[fname].decode("utf-8")
    new_xml, n = re.subn(
        r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
        r"\1 PAGE \\* " + switch + r" \\* MERGEFORMAT \2",
        xml,
    )
    if n:
        data[fname] = new_xml.encode("utf-8")
        patched.append((fname, switch, n))

data["word/document.xml"] = doc_xml.encode("utf-8")

with zipfile.ZipFile(DOCX, "w", zipfile.ZIP_DEFLATED) as zout:
    for n in names:
        zout.writestr(n, data[n])

os.remove(tmp)
print(f"pgNumType removed: {n_removed}")
print(f"footers patched: {patched}")
