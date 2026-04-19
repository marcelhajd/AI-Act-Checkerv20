import type { ModuleAnswers, RiskLevel } from "../types";

interface ClassificationBannerProps {
  answers: ModuleAnswers;
}

function getRiskLevel(answers: ModuleAnswers): RiskLevel {
  const values = Object.values(answers);
  if (values.includes("yes")) return "high";
  if (values.includes("unsure")) return "uncertain";
  if (values.length === 0) return "uncertain";
  const allNo = values.every((v) => v === "no");
  if (allNo) return "low";
  return "uncertain";
}

export function ClassificationBanner({ answers }: ClassificationBannerProps) {
  const values = Object.values(answers);
  if (values.length === 0) return null;

  const level = getRiskLevel(answers);

  const configs = {
    high: {
      icon: "⚠️",
      title: "Likely HIGH-RISK under Annex III",
      text: "Your system is likely a high-risk AI system. Full compliance obligations under the EU AI Act apply, including conformity assessment, technical documentation, human oversight, and registration in the EU database. Proceed through all modules.",
      bg: "rgba(220,38,38,0.1)",
      border: "rgba(220,38,38,0.3)",
      titleColor: "#FCA5A5",
      textColor: "rgba(255,200,200,0.8)",
    },
    uncertain: {
      icon: "⚠️",
      title: "Classification is uncertain",
      text: "One or more responses are marked 'Unsure'. Proceed with the full compliance checklist as a precaution. Classification must be confirmed before market placement — consult a legal expert.",
      bg: "rgba(217,119,6,0.1)",
      border: "rgba(217,119,6,0.3)",
      titleColor: "#FCD34D",
      textColor: "rgba(255,220,150,0.85)",
    },
    low: {
      icon: "✅",
      title: "May not be high-risk under Annex III",
      text: "Your system may not qualify as high-risk. However, some obligations may still apply depending on how your system is used. Consult a legal expert to confirm classification before concluding compliance.",
      bg: "rgba(5,150,105,0.1)",
      border: "rgba(5,150,105,0.3)",
      titleColor: "#6EE7B7",
      textColor: "rgba(180,255,220,0.8)",
    },
  };

  const cfg = configs[level];

  return (
    <div
      className="rounded-xl p-4 mt-4"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
    >
      <div className="flex items-start gap-3">
        <span className="text-xl flex-shrink-0">{cfg.icon}</span>
        <div>
          <p className="font-semibold text-sm font-sans" style={{ color: cfg.titleColor }}>
            {cfg.title}
          </p>
          <p className="text-sm font-sans mt-1 leading-relaxed" style={{ color: cfg.textColor }}>
            {cfg.text}
          </p>
        </div>
      </div>
    </div>
  );
}
