import jsPDF from "jspdf";
import type { EvaluationResult } from "../types";

export function generatePDFReport(result: EvaluationResult): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const NAVY: [number, number, number] = [13, 27, 42];
  const GOLD: [number, number, number] = [232, 168, 56];
  const WHITE: [number, number, number] = [255, 255, 255];
  const LIGHT_GREY: [number, number, number] = [244, 246, 248];
  const DARK_GREY: [number, number, number] = [80, 90, 105];

  const RISK_COLORS: Record<string, [number, number, number]> = {
    prohibited: [220, 38, 38],
    high: [245, 158, 11],
    limited: [59, 130, 246],
    minimal: [16, 185, 129],
    unknown: [107, 114, 128],
  };

  const ROLE_COLORS: Record<string, [number, number, number]> = {
    provider: [59, 130, 246],
    deployer: [139, 92, 246],
    importer: [6, 182, 212],
    distributor: [16, 185, 129],
    unknown: [107, 114, 128],
  };

  function checkPage(needed = 15) {
    if (y + needed > pageHeight - 20) { doc.addPage(); y = 20; }
  }

  function setNavy() { doc.setTextColor(...NAVY); }
  function setGold() { doc.setTextColor(...GOLD); }
  function setGrey() { doc.setTextColor(...DARK_GREY); }
  function setWhite() { doc.setTextColor(...WHITE); }

  // ── Header ─────────────────────────────────────────────────────────────────
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 50, "F");
  doc.setFillColor(...GOLD);
  doc.rect(0, 50, pageWidth, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(28);
  setGold();
  doc.text("Lex", margin, 22);
  const lexWidth = doc.getTextWidth("Lex");
  setWhite();
  doc.text("Ratio", margin + lexWidth, 22);

  doc.setFontSize(8);
  doc.setTextColor(200, 160, 60);
  doc.text("LEGAL INTELLIGENCE, ENGINEERED.", margin, 30);

  doc.setFontSize(13);
  setWhite();
  doc.setFont("helvetica", "bold");
  doc.text("EU AI Act Compliance Assessment Report", margin, 43);

  doc.setFontSize(8);
  doc.setTextColor(180, 190, 200);
  const dateStr = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const dateText = `Generated: ${dateStr}`;
  doc.text(dateText, pageWidth - margin - doc.getTextWidth(dateText), 43);

  y = 65;

  // ── Company info ────────────────────────────────────────────────────────────
  if (result.intake.company_name) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    setNavy();
    doc.text(result.intake.company_name, margin, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    setGrey();
    const sector = result.intake.sector.replace(/_/g, " ");
    doc.text(
      `Sector: ${sector}  |  Size: ${result.intake.company_size}  |  Geography: ${result.intake.geography.replace(/_/g, " ")}`,
      margin, y
    );
    y += 12;
  }

  // ── Role / Risk card ────────────────────────────────────────────────────────
  const riskColor = RISK_COLORS[result.risk_category] ?? DARK_GREY;
  const roleColor = ROLE_COLORS[result.role] ?? DARK_GREY;

  doc.setFillColor(...LIGHT_GREY);
  doc.rect(margin, y, contentWidth, 40, "F");
  doc.setDrawColor(...riskColor);
  doc.setLineWidth(0.5);
  doc.rect(margin, y, contentWidth, 40, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  setNavy();
  doc.text("ROLE", margin + 6, y + 9);
  doc.setFontSize(16);
  doc.setTextColor(...roleColor);
  const roleLabel = result.role.charAt(0).toUpperCase() + result.role.slice(1);
  doc.text(roleLabel, margin + 6, y + 20);

  const halfW = contentWidth / 2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  setNavy();
  doc.text("RISK CATEGORY", margin + halfW + 6, y + 9);
  doc.setFontSize(13);
  doc.setTextColor(...riskColor);
  const riskLabels: Record<string, string> = {
    prohibited: "Prohibited Candidate",
    high: "High Risk",
    limited: "Limited Risk",
    minimal: "Minimal Risk",
    unknown: "Undetermined",
  };
  doc.text(riskLabels[result.risk_category] || result.risk_category, margin + halfW + 6, y + 20);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  setGrey();
  doc.text(`Classification Confidence: ${result.confidence}%`, margin + 6, y + 32);
  doc.text(
    `Rules Fired: ${result.triggered_rules.length}  |  Controls Applicable: ${result.applicable_controls.length}`,
    margin + halfW + 6, y + 32
  );

  y += 50;

  // ── Readiness scores ────────────────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  setNavy();
  doc.text("Readiness Scores", margin, y);
  y += 8;

  const scores = [
    { label: "Implementation Readiness", value: result.readiness_scores.implementation_readiness_pct },
    { label: "Evidence Completeness", value: result.readiness_scores.evidence_completeness_pct },
    { label: "Ownership Coverage", value: result.readiness_scores.ownership_coverage_pct },
  ];

  for (const score of scores) {
    checkPage(14);
    const scoreColor: [number, number, number] =
      score.value >= 70 ? [16, 185, 129] : score.value >= 40 ? [245, 158, 11] : [220, 38, 38];

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    setNavy();
    doc.text(score.label, margin, y + 5);

    const barX = margin + 80;
    const barW = contentWidth - 80 - 22;
    const barH = 4;
    const barY = y + 2;
    doc.setFillColor(220, 220, 220);
    doc.rect(barX, barY, barW, barH, "F");
    doc.setFillColor(...scoreColor);
    doc.rect(barX, barY, (score.value / 100) * barW, barH, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...scoreColor);
    doc.text(`${score.value}%`, pageWidth - margin - 12, y + 5.5);

    y += 12;
  }

  y += 6;

  // ── Triggered rules ─────────────────────────────────────────────────────────
  checkPage(20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  setNavy();
  doc.text("Rules Triggered", margin, y);
  y += 8;

  for (const rule of result.triggered_rules) {
    checkPage(18);

    doc.setFillColor(248, 249, 250);
    doc.rect(margin, y, contentWidth, 14, "F");
    doc.setDrawColor(220, 220, 225);
    doc.setLineWidth(0.2);
    doc.rect(margin, y, contentWidth, 14, "S");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    const ruleIdColor: [number, number, number] = rule.rule_id.includes("P0")
      ? [220, 38, 38]
      : rule.rule_id.includes("H")
      ? [245, 158, 11]
      : rule.rule_id.includes("L")
      ? [59, 130, 246]
      : [16, 185, 129];
    doc.setTextColor(...ruleIdColor);
    doc.text(rule.rule_id, margin + 3, y + 5);
    const ruleIdW = doc.getTextWidth(rule.rule_id) + 6;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    setNavy();
    const descLines = doc.splitTextToSize(rule.description, contentWidth - ruleIdW - 6);
    doc.text(descLines[0] || "", margin + ruleIdW, y + 5);

    doc.setFontSize(7.5);
    setGrey();
    const outcomeLines = doc.splitTextToSize(`→ ${rule.outcome}`, contentWidth - 6);
    doc.text(outcomeLines[0] || "", margin + 3, y + 11);

    y += 16;
  }

  y += 6;

  // ── P1 controls table ───────────────────────────────────────────────────────
  const p1 = result.applicable_controls.filter((c) => c.priority === "P1");
  if (p1.length > 0) {
    checkPage(20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    setNavy();
    doc.text("Priority 1 Controls (Mandatory)", margin, y);
    y += 3;

    doc.setFillColor(...NAVY);
    doc.rect(margin, y, contentWidth, 7, "F");
    doc.setFontSize(8);
    setWhite();
    doc.setFont("helvetica", "bold");
    doc.text("Control", margin + 3, y + 4.5);
    doc.text("Status", pageWidth - margin - 28, y + 4.5);
    y += 7;

    for (let i = 0; i < p1.length; i++) {
      const c = p1[i];
      const gap = result.gaps.find((g) => g.control.control_id === c.control_id);
      const status = gap?.status ?? "not_started";
      const statusLabels: Record<string, string> = {
        implemented: "Done",
        partial: "Partial",
        not_started: "Not Started",
      };
      const statusColors: Record<string, [number, number, number]> = {
        implemented: [16, 185, 129],
        partial: [245, 158, 11],
        not_started: [220, 38, 38],
      };

      checkPage(12);

      if (i % 2 === 0) {
        doc.setFillColor(248, 249, 250);
        doc.rect(margin, y, contentWidth, 10, "F");
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      setNavy();
      doc.text(`${c.control_id}: ${c.title}`, margin + 3, y + 6);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...(statusColors[status] ?? DARK_GREY));
      doc.text(statusLabels[status] || "Unknown", pageWidth - margin - 25, y + 6.5);

      y += 10;
    }
    y += 8;
  }

  // ── Top gaps ────────────────────────────────────────────────────────────────
  const topGaps = result.gaps.filter((g) => g.status !== "implemented").slice(0, 5);
  if (topGaps.length > 0) {
    checkPage(20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    setNavy();
    doc.text("Top Compliance Gaps", margin, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    setGrey();
    doc.text(
      `(${topGaps.length} priority items require attention)`,
      margin + doc.getTextWidth("Top Compliance Gaps") + 4, y
    );
    y += 10;

    for (const gap of topGaps) {
      checkPage(20);

      const gapColor: [number, number, number] =
        gap.status === "partial" ? [245, 158, 11] : [220, 38, 38];

      doc.setFillColor(252, 252, 253);
      doc.rect(margin, y, contentWidth, 16, "F");
      doc.setDrawColor(220, 220, 225);
      doc.setLineWidth(0.2);
      doc.rect(margin, y, contentWidth, 16, "S");
      doc.setFillColor(...gapColor);
      doc.rect(margin, y, 3, 16, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      setNavy();
      doc.text(gap.control.title, margin + 6, y + 6);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      setGrey();
      const descLines = doc.splitTextToSize(gap.control.description, contentWidth - 12);
      doc.text(descLines[0] || "", margin + 6, y + 12);

      doc.setFontSize(6.5);
      setGold();
      doc.text(gap.control.legal_basis_stub, margin + 6, y + 14.5);

      y += 18;
    }
    y += 6;
  }

  // ── CTA footer ──────────────────────────────────────────────────────────────
  checkPage(30);
  doc.setFillColor(...GOLD);
  doc.rect(margin, y, contentWidth, 26, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  setNavy();
  doc.text("Need expert help closing these compliance gaps?", margin + 6, y + 9);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Book a compliance consultation with LexRatio — lexratio.eu", margin + 6, y + 17);

  doc.setFont("helvetica", "italic");
  doc.setFontSize(7);
  doc.setTextColor(60, 40, 0);
  doc.text(
    "This report is for informational compliance support only and does not constitute legal advice. EU Regulation 2024/1689.",
    margin + 6, y + 23
  );

  const filename = `LexRatio_AI_Act_Compliance_${result.intake.company_name || "Report"}_${new Date().toISOString().split("T")[0]}.pdf`;

  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);

  // Try direct download first
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.cssText = "position:fixed;top:-9999px;left:-9999px";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Open in new tab as a guaranteed fallback (browser PDF viewer → native Save)
  setTimeout(() => {
    window.open(url, "_blank", "noopener");
    // Revoke after enough time for both paths to use it
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, 200);
}
