import { MODULES } from "../data/modules";
import type {
  AssessmentAnswers,
  AssessmentResults,
  GapItem,
  ModuleScore,
} from "../types";

export function calculateResults(answers: AssessmentAnswers): AssessmentResults {
  const moduleScores: ModuleScore[] = [];
  const gaps: GapItem[] = [];

  let totalPoints = 0;
  let totalItems = 0;

  for (const module of MODULES) {
    const moduleAnswers = answers[module.id] || {};
    let yesCount = 0;
    let partialCount = 0;
    let noCount = 0;
    let completedItems = 0;

    for (const item of module.items) {
      const answer = moduleAnswers[item.id] ?? null;
      if (answer !== null) completedItems++;

      if (answer === "yes") {
        yesCount++;
        totalPoints += 1;
      } else if (answer === "partial") {
        partialCount++;
        totalPoints += 0.5;
      } else if (answer === "no") {
        noCount++;
      }

      if (answer === "no" || answer === "partial") {
        gaps.push({
          moduleId: module.id,
          moduleName: module.name,
          itemId: item.id,
          itemText: item.text,
          articleRef: item.articleRef,
          answer,
        });
      }

      totalItems++;
    }

    const moduleTotal = module.items.length;
    const modulePoints =
      yesCount * 1 + partialCount * 0.5;
    const score =
      moduleTotal > 0
        ? Math.round((modulePoints / moduleTotal) * 100)
        : 0;

    moduleScores.push({
      moduleId: module.id,
      moduleName: module.name,
      score,
      totalItems: moduleTotal,
      yesCount,
      partialCount,
      noCount,
      completedItems,
    });
  }

  const overallScore =
    totalItems > 0
      ? Math.round((totalPoints / totalItems) * 100)
      : 0;

  return { overallScore, moduleScores, gaps };
}

export function getScoreBand(score: number): {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  emoji: string;
} {
  if (score <= 39) {
    return {
      label: "Critical",
      color: "#DC2626",
      bgColor: "#FEF2F2",
      borderColor: "#FECACA",
      emoji: "🔴",
    };
  } else if (score <= 69) {
    return {
      label: "Partial Compliance",
      color: "#D97706",
      bgColor: "#FFFBEB",
      borderColor: "#FDE68A",
      emoji: "🟡",
    };
  } else {
    return {
      label: "Strong Compliance",
      color: "#059669",
      bgColor: "#ECFDF5",
      borderColor: "#A7F3D0",
      emoji: "🟢",
    };
  }
}
