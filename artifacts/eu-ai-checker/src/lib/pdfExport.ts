import jsPDF from "jspdf";
import type { EvaluationResult, GapControl, Control } from "../types";

// ── Style constants ───────────────────────────────────────────────────────────
const C = {
  NAVY:       [13,  27,  42]  as [number, number, number],
  GOLD:       [232, 168, 56]  as [number, number, number],
  WHITE:      [255, 255, 255] as [number, number, number],
  LIGHT_BG:   [247, 249, 251] as [number, number, number],
  MID_GREY:   [180, 188, 198] as [number, number, number],
  DARK_GREY:  [80,  90,  105] as [number, number, number],
  RULE_BG:    [248, 249, 251] as [number, number, number],
  HEADER_BG:  [30,  50,  80]  as [number, number, number],
  GREEN:      [22,  163, 74]  as [number, number, number],
  AMBER:      [217, 119, 6]   as [number, number, number],
  RED:        [220, 38,  38]  as [number, number, number],
  BLUE:       [37,  99,  235] as [number, number, number],
  PURPLE:     [124, 58,  237] as [number, number, number],
  TEAL:       [13,  148, 136] as [number, number, number],
} as const;

const FONT_SIZE = {
  H1: 18, H2: 12, H3: 10,
  BODY: 8.5, SMALL: 7.5, TINY: 6.5,
} as const;

const LINE = { H1: 10, H2: 8, H3: 6, BODY: 5.5, SMALL: 4.5 } as const;

const MARGIN = 18;
const HEADER_H = 48;
const FOOTER_H = 12;

// ── Risk / Role colour maps ───────────────────────────────────────────────────
const RISK_COLOR: Record<string, [number, number, number]> = {
  prohibited: C.RED,
  high:       C.AMBER,
  limited:    C.BLUE,
  minimal:    C.GREEN,
  unknown:    C.DARK_GREY,
};

const ROLE_COLOR: Record<string, [number, number, number]> = {
  provider:    C.BLUE,
  deployer:    C.PURPLE,
  importer:    C.TEAL,
  distributor: C.GREEN,
  unknown:     C.DARK_GREY,
};

const RISK_LABEL: Record<string, string> = {
  prohibited: "Prohibited",
  high:       "High Risk",
  limited:    "Limited Risk",
  minimal:    "Minimal Risk",
  unknown:    "Undetermined",
};

const STATUS_COLOR: Record<string, [number, number, number]> = {
  implemented: C.GREEN,
  partial:     C.AMBER,
  not_started: C.RED,
};
const STATUS_LABEL: Record<string, string> = {
  implemented: "Implemented",
  partial:     "Partial",
  not_started: "Not Started",
};

// ── Main export ───────────────────────────────────────────────────────────────
export function generatePDFReport(result: EvaluationResult): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const PW = doc.internal.pageSize.getWidth();
  const PH = doc.internal.pageSize.getHeight();
  const CW = PW - MARGIN * 2;
  const generatedAt = new Date();
  const dateStr = generatedAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const timeStr = generatedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const tsStr = `${dateStr}, ${timeStr}`;

  let y = 0;
  let pageNum = 1;

  // ── Helpers ────────────────────────────────────────────────────────────────

  function newPage() {
    addFooter();
    doc.addPage();
    pageNum++;
    y = HEADER_H + 6;
    addPageHeader();
  }

  function ensurePageSpace(needed: number) {
    if (y + needed > PH - FOOTER_H - 4) newPage();
  }

  function addPageHeader() {
    // Slim band at top of continuation pages
    doc.setFillColor(...C.NAVY);
    doc.rect(0, 0, PW, 14, "F");
    doc.setFillColor(...C.GOLD);
    doc.rect(0, 14, PW, 1.5, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...C.GOLD);
    doc.text("Lex", MARGIN, 9);
    const lw = doc.getTextWidth("Lex");
    doc.setTextColor(...C.WHITE);
    doc.text("Ratio", MARGIN + lw, 9);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...C.MID_GREY);
    const label = "EU AI Act Compliance Assessment";
    doc.text(label, PW - MARGIN - doc.getTextWidth(label), 9);
  }

  function addFooter() {
    const totalPageLabel = "of ?"; // replaced after all pages are known
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.TINY);
    doc.setTextColor(...C.DARK_GREY);

    const footerY = PH - 7;
    doc.setDrawColor(...C.MID_GREY);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, PH - 11, PW - MARGIN, PH - 11);

    doc.setTextColor(...C.DARK_GREY);
    doc.text(`Page ${pageNum}`, MARGIN, footerY);

    const disclaimer = "Informational only — not legal advice. EU Regulation 2024/1689.";
    doc.text(disclaimer, MARGIN + CW / 2 - doc.getTextWidth(disclaimer) / 2, footerY);

    const ts = `Generated: ${tsStr}`;
    doc.text(ts, PW - MARGIN - doc.getTextWidth(ts), footerY);
    void totalPageLabel; // page-total injected at the end via replaceAll trick below
  }

  function addSectionTitle(title: string, level: 1 | 2 | 3 = 2, opts?: { color?: [number, number, number] }) {
    const color = opts?.color ?? C.NAVY;
    if (level === 1) {
      ensurePageSpace(16);
      doc.setFillColor(...C.NAVY);
      doc.rect(MARGIN, y, CW, 9, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(FONT_SIZE.H2);
      doc.setTextColor(...C.GOLD);
      doc.text(title.toUpperCase(), MARGIN + 4, y + 6);
      y += 13;
    } else if (level === 2) {
      ensurePageSpace(12);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(FONT_SIZE.H2);
      doc.setTextColor(...color);
      doc.text(title, MARGIN, y);
      doc.setDrawColor(...C.GOLD);
      doc.setLineWidth(0.5);
      doc.line(MARGIN, y + 2, MARGIN + doc.getTextWidth(title), y + 2);
      y += 9;
    } else {
      ensurePageSpace(8);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(FONT_SIZE.H3);
      doc.setTextColor(...color);
      doc.text(title, MARGIN, y);
      y += 6;
    }
  }

  function addKeyValueBlock(pairs: Array<{ label: string; value: string }>, opts?: { colWidth?: number }) {
    const colW = opts?.colWidth ?? 48;
    for (const { label, value } of pairs) {
      ensurePageSpace(7);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(FONT_SIZE.SMALL);
      doc.setTextColor(...C.DARK_GREY);
      doc.text(label + ":", MARGIN, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...C.NAVY);
      const lines = doc.splitTextToSize(value, CW - colW);
      doc.text(lines[0] as string, MARGIN + colW, y);
      y += LINE.BODY;
    }
    y += 2;
  }

  type TableCol = { header: string; width: number; align?: "left" | "right" | "center" };
  type TableRow = string[];

  function addTableWithPagination(cols: TableCol[], rows: TableRow[], opts?: {
    rowHeight?: number;
    stripedBg?: [number, number, number];
    headerBg?: [number, number, number];
    accentCol?: number;
    accentColors?: Record<string, [number, number, number]>;
  }) {
    const rowH = opts?.rowHeight ?? 9;
    const headerBg = opts?.headerBg ?? C.NAVY;
    const stripedBg = opts?.stripedBg ?? C.LIGHT_BG;

    // Table header renderer
    function renderHeader() {
      ensurePageSpace(rowH + 2);
      doc.setFillColor(...headerBg);
      doc.rect(MARGIN, y, CW, rowH, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(FONT_SIZE.SMALL);
      doc.setTextColor(...C.WHITE);
      let cx = MARGIN + 3;
      for (const col of cols) {
        doc.text(col.header, cx, y + 6);
        cx += col.width;
      }
      y += rowH;
    }

    renderHeader();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];

      // Measure max height needed for this row (text wrapping)
      let maxLines = 1;
      let cx2 = MARGIN + 3;
      for (let c = 0; c < cols.length; c++) {
        const wrapped = doc.splitTextToSize(row[c] ?? "", cols[c].width - 4);
        if (wrapped.length > maxLines) maxLines = wrapped.length;
        cx2 += cols[c].width;
      }
      void cx2;
      const cellH = Math.max(rowH, maxLines * LINE.BODY + 4);

      if (y + cellH > PH - FOOTER_H - 4) {
        newPage();
        renderHeader();
      }

      if (i % 2 === 0) {
        doc.setFillColor(...stripedBg);
        doc.rect(MARGIN, y, CW, cellH, "F");
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(FONT_SIZE.SMALL);
      let cx = MARGIN + 3;
      for (let c = 0; c < cols.length; c++) {
        const col = cols[c];
        const cellVal = row[c] ?? "";
        const wrapped = doc.splitTextToSize(cellVal, col.width - 4);

        // Optional accent colour for specific column values
        if (opts?.accentCol === c && opts?.accentColors?.[cellVal]) {
          doc.setTextColor(...opts.accentColors[cellVal]);
          doc.setFont("helvetica", "bold");
        } else {
          doc.setTextColor(...C.NAVY);
          doc.setFont("helvetica", "normal");
        }

        const align = col.align ?? "left";
        if (align === "right") {
          doc.text(wrapped[0] ?? "", cx + col.width - 6, y + 6, { align: "right" });
        } else {
          doc.text(wrapped, cx, y + 6);
        }
        cx += col.width;
      }
      y += cellH;
    }
    y += 4;
  }

  function wrapText(text: string, maxW: number): string[] {
    return doc.splitTextToSize(text, maxW) as string[];
  }

  function addReadinessBar(label: string, value: number) {
    ensurePageSpace(14);
    const scoreColor: [number, number, number] =
      value >= 70 ? C.GREEN : value >= 40 ? C.AMBER : C.RED;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.SMALL);
    doc.setTextColor(...C.DARK_GREY);
    doc.text(label, MARGIN, y + 5);

    const barX = MARGIN + 72;
    const barW = CW - 72 - 20;
    const barH = 5;
    const barY = y + 1.5;

    doc.setFillColor(220, 224, 230);
    doc.roundedRect(barX, barY, barW, barH, 1, 1, "F");
    if (value > 0) {
      doc.setFillColor(...scoreColor);
      doc.roundedRect(barX, barY, Math.max((value / 100) * barW, 2), barH, 1, 1, "F");
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(FONT_SIZE.SMALL);
    doc.setTextColor(...scoreColor);
    const pctText = `${value}%`;
    doc.text(pctText, PW - MARGIN - 2, y + 5.5, { align: "right" });

    y += 12;
  }

  // ── Page 1: Cover / Header ─────────────────────────────────────────────────
  // Full header banner
  doc.setFillColor(...C.NAVY);
  doc.rect(0, 0, PW, HEADER_H, "F");
  doc.setFillColor(...C.GOLD);
  doc.rect(0, HEADER_H, PW, 2, "F");

  // Logo
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.setTextColor(...C.GOLD);
  doc.text("Lex", MARGIN, 22);
  const lw = doc.getTextWidth("Lex");
  doc.setTextColor(...C.WHITE);
  doc.text("Ratio", MARGIN + lw, 22);

  doc.setFontSize(7);
  doc.setTextColor(180, 148, 60);
  doc.text("LEGAL INTELLIGENCE, ENGINEERED.", MARGIN, 29);

  // Report title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...C.WHITE);
  doc.text("EU AI Act Compliance Assessment Report", MARGIN, 40);

  // Date top-right
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...C.MID_GREY);
  const dateLabel = `Generated: ${tsStr}`;
  doc.text(dateLabel, PW - MARGIN - doc.getTextWidth(dateLabel), 40);

  y = HEADER_H + 10;

  // ── Company info block ─────────────────────────────────────────────────────
  const useCaseSummary = result.answers.find((a) => a.question_id === "use_case_summary")?.value ?? null;

  if (result.intake.company_name) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(FONT_SIZE.H1);
    doc.setTextColor(...C.NAVY);
    doc.text(result.intake.company_name, MARGIN, y);
    y += LINE.H1;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.BODY);
    doc.setTextColor(...C.DARK_GREY);
    const meta = [
      result.intake.sector.replace(/_/g, " "),
      result.intake.company_size,
      result.intake.geography.replace(/_/g, " "),
    ].filter(Boolean).join("   ·   ");
    doc.text(meta, MARGIN, y);
    y += LINE.BODY + 3;

    if (useCaseSummary) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(FONT_SIZE.SMALL);
      doc.setTextColor(...C.DARK_GREY);
      const ucLabel = "Use Case: ";
      doc.setFont("helvetica", "bold");
      doc.text(ucLabel, MARGIN, y);
      const ucLabelW = doc.getTextWidth(ucLabel);
      doc.setFont("helvetica", "normal");
      const ucLines = wrapText(useCaseSummary, CW - ucLabelW);
      doc.text(ucLines[0] ?? "", MARGIN + ucLabelW, y);
      y += LINE.SMALL + 2;
    }
    y += 3;
  }

  // ── Executive summary card ─────────────────────────────────────────────────
  addSectionTitle("Executive Summary", 1);

  const riskColor = RISK_COLOR[result.risk_category] ?? C.DARK_GREY;
  const roleColor = ROLE_COLOR[result.role] ?? C.DARK_GREY;
  const cardH = 46;

  doc.setFillColor(...C.LIGHT_BG);
  doc.roundedRect(MARGIN, y, CW, cardH, 2, 2, "F");
  doc.setDrawColor(...riskColor);
  doc.setLineWidth(0.4);
  doc.roundedRect(MARGIN, y, CW, cardH, 2, 2, "S");
  // Left accent bar
  doc.setFillColor(...riskColor);
  doc.rect(MARGIN, y, 3, cardH, "F");

  const colW3 = CW / 3;

  // Column 1: Role
  doc.setFont("helvetica", "bold");
  doc.setFontSize(FONT_SIZE.TINY);
  doc.setTextColor(...C.DARK_GREY);
  doc.text("ROLE", MARGIN + 8, y + 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...roleColor);
  doc.text(result.role.charAt(0).toUpperCase() + result.role.slice(1), MARGIN + 8, y + 21);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(FONT_SIZE.TINY);
  doc.setTextColor(...C.DARK_GREY);
  doc.text(`Confidence: ${result.confidence}%`, MARGIN + 8, y + 30);
  doc.text(`Rules fired: ${result.triggered_rules.length}`, MARGIN + 8, y + 36);
  doc.text(`Controls: ${result.applicable_controls.length}`, MARGIN + 8, y + 42);

  // Divider
  doc.setDrawColor(...C.MID_GREY);
  doc.setLineWidth(0.2);
  doc.line(MARGIN + colW3, y + 6, MARGIN + colW3, y + cardH - 6);

  // Column 2: Risk Category
  doc.setFont("helvetica", "bold");
  doc.setFontSize(FONT_SIZE.TINY);
  doc.setTextColor(...C.DARK_GREY);
  doc.text("RISK CATEGORY", MARGIN + colW3 + 6, y + 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...riskColor);
  doc.text(RISK_LABEL[result.risk_category] ?? result.risk_category, MARGIN + colW3 + 6, y + 21);

  // Divider
  doc.line(MARGIN + colW3 * 2, y + 6, MARGIN + colW3 * 2, y + cardH - 6);

  // Column 3: Readiness summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(FONT_SIZE.TINY);
  doc.setTextColor(...C.DARK_GREY);
  doc.text("READINESS", MARGIN + colW3 * 2 + 6, y + 10);

  const scores = [
    { label: "Implementation", value: result.readiness_scores.implementation_readiness_pct },
    { label: "Evidence",       value: result.readiness_scores.evidence_completeness_pct },
    { label: "Ownership",      value: result.readiness_scores.ownership_coverage_pct },
  ];
  let sy = y + 18;
  for (const sc of scores) {
    const sc_color: [number, number, number] = sc.value >= 70 ? C.GREEN : sc.value >= 40 ? C.AMBER : C.RED;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.TINY);
    doc.setTextColor(...C.DARK_GREY);
    doc.text(`${sc.label}:`, MARGIN + colW3 * 2 + 6, sy);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...sc_color);
    doc.text(`${sc.value}%`, MARGIN + colW3 * 2 + 42, sy);
    sy += 7;
  }

  y += cardH + 8;

  // Explanation summary
  if (result.explanation_summary) {
    ensurePageSpace(20);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(FONT_SIZE.BODY);
    doc.setTextColor(...C.DARK_GREY);
    const sumLines = wrapText(result.explanation_summary, CW - 10);
    doc.text(sumLines, MARGIN + 5, y);
    y += sumLines.length * LINE.BODY + 6;
  }

  // Disclaimer
  ensurePageSpace(10);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(FONT_SIZE.TINY);
  doc.setTextColor(...C.MID_GREY);
  doc.text(
    "This report is generated automatically. Classifications should be reviewed by a qualified legal professional.",
    MARGIN, y
  );
  y += 10;

  // ── Readiness Scores (detailed) ────────────────────────────────────────────
  addSectionTitle("Readiness Scores", 1);

  addReadinessBar("Implementation Readiness", result.readiness_scores.implementation_readiness_pct);
  addReadinessBar("Evidence Completeness",    result.readiness_scores.evidence_completeness_pct);
  addReadinessBar("Ownership Coverage",        result.readiness_scores.ownership_coverage_pct);

  y += 4;

  // ── Triggered Rules ────────────────────────────────────────────────────────
  addSectionTitle("Triggered Rules", 1);

  if (result.triggered_rules.length === 0) {
    ensurePageSpace(10);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(FONT_SIZE.BODY);
    doc.setTextColor(...C.DARK_GREY);
    doc.text("No rules were triggered for this assessment.", MARGIN, y);
    y += 10;
  } else {
    addTableWithPagination(
      [
        { header: "Rule ID",     width: 28 },
        { header: "Description", width: CW - 28 - 60 - 26 },
        { header: "Article Ref", width: 60 },
        { header: "Outcome",     width: 26 },
      ],
      result.triggered_rules.map((r) => [
        r.rule_id,
        r.description,
        r.article_ref ?? "",
        r.outcome,
      ]),
      {
        accentCol: 3,
        accentColors: {
          applies:      C.AMBER,
          "not_applicable": C.GREEN,
          applies_if:   C.BLUE,
        },
      }
    );
  }

  // ── Applicable Controls Checklist ──────────────────────────────────────────
  addSectionTitle("Applicable Controls Checklist", 1);

  const allControls = result.applicable_controls;
  if (allControls.length === 0) {
    ensurePageSpace(10);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(FONT_SIZE.BODY);
    doc.setTextColor(...C.DARK_GREY);
    doc.text("No applicable controls identified.", MARGIN, y);
    y += 10;
  } else {
    for (const priority of ["P1", "P2", "P3"] as const) {
      const group = allControls.filter((c: Control) => c.priority === priority);
      if (group.length === 0) continue;

      const priorityLabel = {
        P1: "Priority 1 — Mandatory",
        P2: "Priority 2 — Recommended",
        P3: "Priority 3 — Good Practice",
      }[priority];

      addSectionTitle(priorityLabel, 2, {
        color: priority === "P1" ? C.RED : priority === "P2" ? C.AMBER : C.DARK_GREY,
      });

      addTableWithPagination(
        [
          { header: "ID",           width: 22 },
          { header: "Title",        width: CW - 22 - 55 - 22 },
          { header: "Legal Basis",  width: 55 },
          { header: "Status",       width: 22 },
        ],
        group.map((c: Control) => {
          const gap = result.gaps.find((g: GapControl) => g.control.control_id === c.control_id);
          const status = gap?.status ?? "not_started";
          return [c.control_id, c.title, c.legal_basis_stub, STATUS_LABEL[status] ?? status];
        }),
        {
          accentCol: 3,
          accentColors: STATUS_COLOR,
        }
      );
    }
  }

  // ── Gap Analysis ───────────────────────────────────────────────────────────
  addSectionTitle("Gap Analysis", 1);

  const openGaps = result.gaps.filter((g: GapControl) => g.status !== "implemented");

  if (openGaps.length === 0) {
    ensurePageSpace(10);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(FONT_SIZE.BODY);
    doc.setTextColor(...C.GREEN);
    doc.text("All applicable controls are implemented. No gaps identified.", MARGIN, y);
    y += 10;
  } else {
    ensurePageSpace(8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(FONT_SIZE.SMALL);
    doc.setTextColor(...C.DARK_GREY);
    doc.text(
      `${openGaps.length} gap${openGaps.length === 1 ? "" : "s"} identified requiring attention.`,
      MARGIN, y
    );
    y += 7;

    addTableWithPagination(
      [
        { header: "Control ID",       width: 28 },
        { header: "Title",            width: CW - 28 - 26 - 22 - 22 },
        { header: "Gap Status",       width: 26 },
        { header: "Evidence",         width: 22, align: "center" },
        { header: "Owner",            width: 22, align: "center" },
      ],
      result.gaps.map((g: GapControl) => [
        g.control.control_id,
        g.control.title,
        STATUS_LABEL[g.status] ?? g.status,
        g.evidence_available ? "Yes" : "No",
        g.owner_assigned ? "Yes" : "No",
      ]),
      {
        accentCol: 2,
        accentColors: STATUS_COLOR,
      }
    );

    // Critical gaps detail cards (P1 not_started only)
    const critical = result.gaps.filter(
      (g: GapControl) => g.control.priority === "P1" && g.status === "not_started"
    );

    if (critical.length > 0) {
      addSectionTitle("Critical Gaps (P1 — Not Started)", 2, { color: C.RED });

      for (const gap of critical) {
        const cardH2 = 18;
        ensurePageSpace(cardH2 + 2);

        doc.setFillColor(255, 248, 248);
        doc.rect(MARGIN, y, CW, cardH2, "F");
        doc.setDrawColor(...C.RED);
        doc.setLineWidth(0.3);
        doc.rect(MARGIN, y, CW, cardH2, "S");
        doc.setFillColor(...C.RED);
        doc.rect(MARGIN, y, 3, cardH2, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(FONT_SIZE.SMALL);
        doc.setTextColor(...C.NAVY);
        doc.text(`${gap.control.control_id}: ${gap.control.title}`, MARGIN + 6, y + 6);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(FONT_SIZE.TINY);
        doc.setTextColor(...C.DARK_GREY);
        const descLines = wrapText(gap.control.description ?? "", CW - 14);
        doc.text(descLines[0] ?? "", MARGIN + 6, y + 12);

        doc.setTextColor(...C.GOLD);
        doc.text(gap.control.legal_basis_stub ?? "", MARGIN + 6, y + 16);

        y += cardH2 + 3;
      }
      y += 4;
    }
  }

  // ── CTA / Closing ──────────────────────────────────────────────────────────
  ensurePageSpace(30);
  doc.setFillColor(...C.GOLD);
  doc.roundedRect(MARGIN, y, CW, 26, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(FONT_SIZE.H2);
  doc.setTextColor(...C.NAVY);
  doc.text("Need expert help closing these compliance gaps?", MARGIN + 5, y + 9);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(FONT_SIZE.BODY);
  const ctaText = "Book a Compliance Consultation: lexratio.eu/contact";
  doc.text(ctaText, MARGIN + 5, y + 17);
  doc.link(MARGIN + 5, y + 13, doc.getTextWidth(ctaText), 6, {
    url: "https://lexratio.eu/contact",
  });

  doc.setFont("helvetica", "italic");
  doc.setFontSize(FONT_SIZE.TINY);
  doc.setTextColor(60, 40, 0);
  doc.text(
    "This report is for informational compliance support only and does not constitute legal advice. EU Regulation 2024/1689.",
    MARGIN + 5, y + 23
  );
  y += 30;

  // ── Add footer to last page ────────────────────────────────────────────────
  addFooter();

  // ── Output ────────────────────────────────────────────────────────────────
  const safeName = (result.intake.company_name || "Report")
    .replace(/[^a-zA-Z0-9_\-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 50);
  const filename = `LexRatio_EU_AI_Act_${safeName}_${generatedAt.toISOString().split("T")[0]}.pdf`;

  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.cssText = "position:fixed;top:-9999px;left:-9999px";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
