/* SCP-5000 完全通关攻略 —— docx 生成器
 * 结构：封面（R1 配方，DM-1 深青调）→ 目录（罗马页码）→ 正文（阿拉伯页码）
 * 规范：Profile A 正式文档 —— SimHei 标题 / SimSun 正文 12pt / 1.3 倍行距 / 首行缩进 2 字符
 */

const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, PageNumber, NumberFormat, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, TableLayoutType, SectionType,
  TableOfContents, LevelFormat,
} = require("docx");
const fs = require("fs");
const path = require("path");

const content = [
  ...require("./content1.js"),
  ...require("./content2.js"),
];

/* ---------------- 调色板（DM-1 深青，正文表格用降饱和衍生色） ---------------- */
const PAL = {
  bg: "162235",
  accent: "37DCF2",
  cover: { titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F", footerColor: "687078" },
  table: { headerBg: "1B6B7A", headerText: "FFFFFF", innerLine: "C8DDE2", surface: "EDF3F5" },
  h1: "0F2438",
  h2: "17505E",
  body: "000000",
  secondary: "5B6B7D",
};

const F_HEAD = { ascii: "Times New Roman", eastAsia: "SimHei" };
const F_BODY = { ascii: "Times New Roman", eastAsia: "SimSun" };
const F_UI = { ascii: "Arial", eastAsia: "Microsoft YaHei" };

/* ---------------- 边框常量 ---------------- */
const noBorders = {
  top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
};
const allNoBorders = {
  ...noBorders,
  insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE },
};

/* ---------------- 封面工具（design-system.md 原版） ---------------- */
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const breakAfter = new Set([..."\uff0c\u3002\u3001\uff1b\uff1a\uff01\uff1f", ..."\u7684\u4e0e\u548c\u53ca\u4e4b\u5728\u4e8e\u4e3a", ..."-_\u2014\u2013\u00b7/", ..." \t"]);
  const lines = [];
  let remaining = title;
  while (remaining.length > charsPerLine) {
    let breakAt = -1;
    for (let i = charsPerLine; i >= Math.floor(charsPerLine * 0.6); i--) {
      if (i < remaining.length && breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
    }
    if (breakAt === -1) {
      const limit = Math.min(remaining.length, Math.ceil(charsPerLine * 1.3));
      for (let i = charsPerLine + 1; i < limit; i++) {
        if (breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
      }
    }
    if (breakAt === -1) {
      breakAt = charsPerLine;
      const prevChar = remaining[breakAt - 1], nextChar = remaining[breakAt];
      if (prevChar && nextChar && !breakAfter.has(prevChar) && !breakAfter.has(nextChar) &&
          /[\u4e00-\u9fff]/.test(prevChar) && /[\u4e00-\u9fff]/.test(nextChar)) {
        breakAt = breakAt - 1;
      }
    }
    lines.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  if (remaining) lines.push(remaining);
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += last;
  }
  return lines;
}

function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const charWidth = (pt) => pt * 20;
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / charWidth(pt));
  let titlePt = preferredPt;
  let lines;
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt);
    if (cpl < 2) { titlePt -= 2; continue; }
    lines = splitTitleLines(title, cpl);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) {
    const cpl = charsPerLine(minPt);
    lines = splitTitleLines(title, cpl);
    titlePt = minPt;
  }
  return { titlePt, titleLines: lines };
}

function calcCoverSpacing(params) {
  const {
    titleLineCount = 1, titlePt = 36, hasSubtitle = false,
    hasEnglishLabel = false, metaLineCount = 0,
    fixedHeight = 800, pageHeight = 16838,
    marginTop = 0, marginBottom = 0,
  } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const remainingSpace = usableHeight - contentHeight;
  const safeRemaining = Math.max(remainingSpace, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

/* ---------------- 封面 R1（纯段落左对齐） ---------------- */
function buildCoverR1(config) {
  const P = config.palette;
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length,
    fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 };
  const children = [];

  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));

  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
      children: [new TextRun({
        text: config.englishLabel.split("").join("  "),
        size: 18, color: P.accent, font: { ascii: "Calibri", eastAsia: "SimHei" }, characterSpacing: 40,
      })],
    }));
  }

  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({
        text: titleLines[i], size: titleSize, bold: true,
        color: P.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" },
      })],
    }));
  }

  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: P.subtitleColor, font: F_UI })],
    }));
  }

  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: P.metaColor, font: F_UI })],
    }));
  }

  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));

  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: P.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: P.footerColor, font: { ascii: "Arial" } }),
    ],
  }));

  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders,
        children,
      })],
    })],
  })];
}

/* ---------------- 正文构件 ---------------- */
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 400, after: 180, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: PAL.h1, font: F_HEAD })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 260, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: PAL.h2, font: F_HEAD })],
  });
}
function para(text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    indent: { firstLine: 480 },
    spacing: { line: 312, after: 80 },
    children: [new TextRun({ text, size: 24, color: PAL.body, font: F_BODY })],
  });
}
function tip(text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    indent: { left: 240, right: 240 },
    spacing: { line: 312, before: 140, after: 140 },
    shading: { type: ShadingType.CLEAR, fill: PAL.table.surface },
    border: { left: { style: BorderStyle.SINGLE, size: 16, color: PAL.table.headerBg, space: 10 } },
    children: [
      new TextRun({ text: "提示　", bold: true, size: 22, color: PAL.h2, font: F_HEAD }),
      new TextRun({ text, size: 22, color: "1A2430", font: F_BODY }),
    ],
  });
}
function steps(items, ref) {
  return items.map((it, idx) => new Paragraph({
    numbering: { reference: ref, level: 0 },
    alignment: AlignmentType.LEFT,
    spacing: { line: 312, after: idx === items.length - 1 ? 120 : 60 },
    children: [new TextRun({ text: it, size: 24, color: PAL.body, font: F_BODY })],
  }));
}
function tbl(spec) {
  const { title, widths, header, rows, center = [] } = spec;
  const out = [];
  if (title) {
    out.push(new Paragraph({
      keepNext: true,
      alignment: AlignmentType.LEFT,
      spacing: { before: 200, after: 100, line: 312 },
      children: [new TextRun({ text: title, bold: true, size: 21, color: PAL.h1, font: F_HEAD })],
    }));
  }
  const mkCell = (text, isHeader, w, ci, zebra) => new TableCell({
    width: { size: w, type: WidthType.PERCENTAGE },
    shading: isHeader
      ? { type: ShadingType.CLEAR, fill: PAL.table.headerBg }
      : (zebra ? { type: ShadingType.CLEAR, fill: PAL.table.surface } : undefined),
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    children: [new Paragraph({
      alignment: (isHeader || center.includes(ci)) ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { line: 312 },
      children: [new TextRun({
        text, bold: isHeader, size: 21,
        color: isHeader ? PAL.table.headerText : "1A2430",
        font: isHeader ? F_HEAD : F_BODY,
      })],
    })],
  });
  const trs = [];
  trs.push(new TableRow({
    tableHeader: true, cantSplit: true,
    children: header.map((t, ci) => mkCell(t, true, widths[ci], ci, false)),
  }));
  rows.forEach((r, ri) => {
    trs.push(new TableRow({
      cantSplit: true,
      children: r.map((t, ci) => mkCell(t, false, widths[ci], ci, ri % 2 === 1)),
    }));
  });
  out.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 8, color: PAL.table.headerBg },
      bottom: { style: BorderStyle.SINGLE, size: 8, color: PAL.table.headerBg },
      left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: PAL.table.innerLine },
      insideVertical: { style: BorderStyle.NONE },
    },
    rows: trs,
  }));
  out.push(new Paragraph({ spacing: { after: 120, line: 312 }, children: [] }));
  return out;
}

/* ---------------- 内容渲染 ---------------- */
const numberingConfigs = [];
let stepsCounter = 0;
const bodyChildren = [];
for (const block of content) {
  if (block.h1) bodyChildren.push(h1(block.h1));
  else if (block.h2) bodyChildren.push(h2(block.h2));
  else if (block.p) bodyChildren.push(para(block.p));
  else if (block.tip) bodyChildren.push(tip(block.tip));
  else if (block.steps) {
    stepsCounter += 1;
    const ref = "steps-" + stepsCounter;
    numberingConfigs.push({
      reference: ref,
      levels: [{
        level: 0, format: LevelFormat.DECIMAL, text: "%1.",
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 620, hanging: 360 } } },
      }],
    });
    bodyChildren.push(...steps(block.steps, ref));
  } else if (block.table) bodyChildren.push(...tbl(block.table));
}

/* ---------------- 页脚 / 页眉 ---------------- */
function pageNumFooter() {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { line: 240 },
      children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "888888", font: { ascii: "Arial" } })],
    })],
  });
}
function docHeader() {
  return new Header({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { line: 240 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 2, color: "CCCCCC", space: 4 } },
      children: [new TextRun({ text: "SCP-5000：绝对排斥 · 完全通关攻略", size: 16, color: "999999", font: F_UI })],
    })],
  });
}

/* ---------------- 文档组装 ---------------- */
const coverConfig = {
  title: "绝对排斥 · 完全通关攻略",
  subtitle: "《SCP-5000》传说之下式网页 RPG —— 全流程 · 全档案 · 双结局指南",
  englishLabel: "SCP-5000 WALKTHROUGH",
  metaLines: [
    "适用版本：v4 第四轮优化版（音量调节 / 配乐 v2 / 特效全量）",
    "流程覆盖：序章 → 第一章 → 第二章 → 第三章 → 终章",
    "收录内容：17+1 篇档案 · 8 种敌人 · 3 段插叙 · 双结局与真结局",
  ],
  footerLeft: "SCP-5000 : ABSOLUTE EXCLUSION",
  footerRight: "CC BY-SA 3.0",
  palette: {
    bg: PAL.bg, titleColor: PAL.cover.titleColor, subtitleColor: PAL.cover.subtitleColor,
    metaColor: PAL.cover.metaColor, accent: PAL.accent, footerColor: PAL.cover.footerColor,
  },
};

const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };

const doc = new Document({
  creator: "Super Z",
  title: "SCP-5000：绝对排斥 完全通关攻略",
  styles: {
    default: {
      document: {
        run: { font: F_BODY, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: F_HEAD, size: 32, bold: true, color: PAL.h1 },
        paragraph: { spacing: { before: 400, after: 180, line: 312 } },
      },
      heading2: {
        run: { font: F_HEAD, size: 28, bold: true, color: PAL.h2 },
        paragraph: { spacing: { before: 260, after: 120, line: 312 } },
      },
    },
  },
  numbering: { config: numberingConfigs },
  sections: [
    /* 第 1 节：封面（边距 0，无页脚） */
    {
      properties: {
        page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      children: buildCoverR1(coverConfig),
    },
    /* 第 2 节：目录（罗马页码） */
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      footers: { default: pageNumFooter() },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360, line: 480, lineRule: "atLeast" },
          children: [new TextRun({ text: "目  录", bold: true, size: 32, font: F_HEAD, color: PAL.h1 })],
        }),
        new TableOfContents("Table of Contents", {
          hyperlink: true,
          headingStyleRange: "1-2",
        }),
        new Paragraph({
          spacing: { before: 200, line: 312 },
          children: [new TextRun({
            text: "注：本目录由域代码生成。文档编辑后如需刷新页码，请在目录上点击右键并选择「更新域 → 更新整个目录」。",
            italics: true, size: 18, color: "888888", font: F_BODY,
          })],
        }),
      ],
    },
    /* 第 3 节：正文（阿拉伯页码从 1 起） */
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: docHeader() },
      footers: { default: pageNumFooter() },
      children: bodyChildren,
    },
  ],
});

const OUT = path.resolve(__dirname, "../../download/SCP-5000完全通关攻略.docx");
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log("written:", OUT, buf.length, "bytes");
});
