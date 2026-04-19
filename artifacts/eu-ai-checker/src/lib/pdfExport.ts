import type { AssessmentResults } from "../types";
import { getScoreBand } from "./scoring";

declare global {
  interface Window {
    jspdf: { jsPDF: new (...args: unknown[]) => JsPDFInstance };
  }
}

interface JsPDFInstance {
  setFont: (font: string, style?: string) => void;
  setFontSize: (size: number) => void;
  setTextColor: (r: number, g?: number, b?: number) => void;
  setFillColor: (r: number, g?: number, b?: number) => void;
  setDrawColor: (r: number, g?: number, b?: number) => void;
  setLineWidth: (w: number) => void;
  text: (text: string | string[], x: number, y: number, options?: Record<string, unknown>) => void;
  rect: (x: number, y: number, w: number, h: number, style?: string) => void;
  line: (x1: number, y1: number, x2: number, y2: number) => void;
  addPage: () => void;
  save: (filename: string) => void;
  internal: { pageSize: { getWidth: () => number; getHeight: () => number } };
  splitTextToSize: (text: string, maxWidth: number) => string[];
  getTextWidth: (text: string) => number;
}

function loadJsPDF(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.jspdf) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src =
      "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load jsPDF"));
    document.head.appendChild(script);
  });
}

export async function generatePDFReport(results: AssessmentResults): Promise<void> {
  await loadJsPDF();

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const NAVY = [13, 27, 42] as const;
  const GOLD = [232, 168, 56] as const;
  const WHITE = [255, 255, 255] as const;
  const LIGHT_GREY = [244, 246, 248] as const;
  const DARK_GREY = [80, 90, 105] as const;

  function checkPage(needed = 15) {
    if (y + needed > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
  }

  function setNavy() { doc.setTextColor(...NAVY); }
  function setGold() { doc.setTextColor(...GOLD); }
  function setGrey() { doc.setTextColor(...DARK_GREY); }
  function setWhite() { doc.setTextColor(...WHITE); }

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

  doc.setFontSize(14);
  setWhite();
  doc.setFont("helvetica", "bold");
  doc.text("EU AI Act Compliance Assessment Report", margin, 43);

  doc.setFontSize(8);
  doc.setTextColor(180, 190, 200);
  const dateStr = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const dateText = `Generated: ${dateStr}`;
  doc.text(dateText, pageWidth - margin - doc.getTextWidth(dateText), 43);

  y = 65;

  const band = getScoreBand(results.overallScore);
  const bandColors: Record<string, [number, number, number]> = {
    "Critical": [220, 38, 38],
    "Partial Compliance": [217, 119, 6],
    "Strong Compliance": [5, 150, 105],
  };
  const bandRGB = bandColors[band.label] || [80, 90, 105];

  doc.setFillColor(...LIGHT_GREY);
  doc.rect(margin, y, contentWidth, 36, "F");
  doc.setDrawColor(...(bandRGB));
  doc.setLineWidth(0.5);
  doc.rect(margin, y, contentWidth, 36, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(36);
  doc.setTextColor(...bandRGB);
  doc.text(`${results.overallScore}%`, margin + 8, y + 22);

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  setNavy();
  doc.text("Overall Compliance Score", margin + 45, y + 12);

  doc.setFontSize(11);
  doc.setTextColor(...bandRGB);
  doc.setFont("helvetica", "bold");
  doc.text(`${band.emoji} ${band.label}`, margin + 45, y + 22);

  doc.setFontSize(8);
  setGrey();
  doc.setFont("helvetica", "normal");
  doc.text(
    "Score = (Yes × 1 + Partial × 0.5) / Total items × 100  |  EU Regulation 2024/1689",
    margin + 45,
    y + 31
  );

  y += 46;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  setNavy();
  doc.text("Module Scores", margin, y);
  y += 8;

  doc.setFillColor(...NAVY);
  doc.rect(margin, y, contentWidth, 7, "F");
  doc.setFontSize(8);
  setWhite();
  doc.setFont("helvetica", "bold");
  doc.text("Module", margin + 3, y + 4.5);
  doc.text("Score", pageWidth - margin - 22, y + 4.5);
  y += 7;

  for (let i = 0; i < results.moduleScores.length; i++) {
    const ms = results.moduleScores[i];
    checkPage(12);

    if (i % 2 === 0) {
      doc.setFillColor(248, 249, 250);
      doc.rect(margin, y, contentWidth, 10, "F");
    }

    const modBand = getScoreBand(ms.score);
    const modRGB = bandColors[modBand.label] || [80, 90, 105];

    doc.setFontSize(8.5);
    setNavy();
    doc.setFont("helvetica", "normal");
    doc.text(`${ms.moduleId}. ${ms.moduleName}`, margin + 3, y + 6);

    const barX = pageWidth - margin - 55;
    const barW = 35;
    const barH = 3.5;
    const barY = y + 3.5;
    doc.setFillColor(220, 220, 220);
    doc.rect(barX, barY, barW, barH, "F");
    doc.setFillColor(...modRGB);
    doc.rect(barX, barY, (ms.score / 100) * barW, barH, "F");

    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...modRGB);
    doc.text(`${ms.score}%`, pageWidth - margin - 15, y + 6.5);

    y += 10;
  }

  y += 8;

  if (results.gaps.length > 0) {
    checkPage(20);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    setNavy();
    doc.text("Compliance Gaps", margin, y);

    doc.setFontSize(8);
    setGrey();
    doc.setFont("helvetica", "normal");
    doc.text(
      `${results.gaps.length} items require attention (No or Partial responses)`,
      margin,
      y + 6
    );
    y += 14;

    let currentModuleId = -1;

    for (const gap of results.gaps) {
      if (gap.moduleId !== currentModuleId) {
        checkPage(14);
        currentModuleId = gap.moduleId;

        doc.setFillColor(...NAVY);
        doc.rect(margin, y, contentWidth, 7, "F");
        setWhite();
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text(
          `Module ${gap.moduleId}: ${gap.moduleName}`,
          margin + 3,
          y + 4.7
        );
        y += 7;
      }

      const isNo = gap.answer === "no";
      const gapColor: [number, number, number] = isNo ? [220, 38, 38] : [217, 119, 6];
      const badgeText = isNo ? "No" : "Partial";

      checkPage(18);

      doc.setFillColor(252, 252, 253);
      doc.rect(margin, y, contentWidth, 14, "F");
      doc.setDrawColor(220, 220, 225);
      doc.setLineWidth(0.2);
      doc.rect(margin, y, contentWidth, 14, "S");

      doc.setFillColor(...gapColor);
      doc.rect(margin, y, 3, 14, "F");

      const badgeW = doc.getTextWidth(badgeText) + 4;
      doc.setFillColor(...gapColor);
      doc.rect(pageWidth - margin - badgeW - 3, y + 3.5, badgeW, 5, "F");
      setWhite();
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.text(badgeText, pageWidth - margin - badgeW - 1, y + 7.2);

      doc.setFontSize(8);
      setNavy();
      doc.setFont("helvetica", "normal");
      const itemLines = doc.splitTextToSize(gap.itemText, contentWidth - badgeW - 18);
      doc.text(itemLines[0] || gap.itemText, margin + 6, y + 5.5);
      if (itemLines.length > 1) {
        doc.text(itemLines[1], margin + 6, y + 10);
      }

      doc.setFontSize(6.5);
      setGold();
      doc.text(gap.articleRef, margin + 6, y + 12);

      y += 16;
    }
  }

  y += 12;
  checkPage(30);

  doc.setFillColor(...GOLD);
  doc.rect(margin, y, contentWidth, 26, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  setNavy();
  doc.text("Need expert help closing these compliance gaps?", margin + 6, y + 9);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    "Book a compliance consultation with LexRatio — lexratio.eu",
    margin + 6,
    y + 17
  );

  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(60, 40, 0);
  doc.text(
    "This report is for informational purposes only and does not constitute legal advice.",
    margin + 6,
    y + 23
  );

  doc.save(`LexRatio_AI_Act_Compliance_Report_${new Date().toISOString().split("T")[0]}.pdf`);
}
