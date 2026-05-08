import { useState } from "react";
import { Logo } from "./Logo";
import { Footer } from "./Footer";
import type { IntakeData } from "../types";

const SECTORS = [
  { value: "employment", label: "Employment & HR", description: "CV screening, performance monitoring, workforce analytics" },
  { value: "education", label: "Education & Training", description: "Student assessment, admissions, tutoring systems" },
  { value: "healthcare", label: "Healthcare & Medical", description: "Diagnosis, treatment recommendations, patient monitoring" },
  { value: "critical_infrastructure", label: "Critical Infrastructure", description: "Energy, water, transport, financial infrastructure" },
  { value: "law_enforcement", label: "Law Enforcement", description: "Risk scoring, predictive policing, investigation tools" },
  { value: "migration_border", label: "Migration & Border Control", description: "Asylum, visa, or border management systems" },
  { value: "judicial", label: "Judicial & Legal", description: "Court decisions, legal analysis, criminal justice" },
  { value: "finance", label: "Financial Services", description: "Credit scoring, insurance, investment advice" },
  { value: "marketing", label: "Marketing & Advertising", description: "Personalisation, targeting, recommendation" },
  { value: "other", label: "Other / General Business", description: "General operational, productivity, or analytical tools" },
];

const SIZES = [
  { value: "startup", label: "Startup", description: "< 10 employees or early stage" },
  { value: "sme", label: "SME", description: "10–249 employees" },
  { value: "large", label: "Large Enterprise", description: "250–999 employees" },
  { value: "enterprise", label: "Global Enterprise", description: "1,000+ employees" },
];

const GEOGRAPHIES = [
  { value: "eu_only", label: "EU-based only", description: "We operate exclusively within the European Union" },
  { value: "eu_plus", label: "EU + other markets", description: "Primary EU presence with international operations" },
  { value: "global", label: "Global / non-EU headquartered", description: "We operate globally or are headquartered outside the EU" },
  { value: "eu_importing", label: "Importing into the EU", description: "We bring AI systems from outside the EU into the EU market" },
];

interface Props {
  intake: IntakeData;
  onComplete: (data: IntakeData) => void;
  onBack: () => void;
}

export function IntakeScreen({ intake, onComplete, onBack }: Props) {
  const [form, setForm] = useState<IntakeData>(intake);
  const [errors, setErrors] = useState<Partial<Record<keyof IntakeData, string>>>({});

  const validate = () => {
    const newErrors: Partial<Record<keyof IntakeData, string>> = {};
    if (!form.sector) newErrors.sector = "Please select a sector";
    if (!form.company_size) newErrors.company_size = "Please select your company size";
    if (!form.geography) newErrors.geography = "Please select your geography";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validate()) {
      onComplete(form);
    }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#0D1B2A" }}>
      <header
        className="sticky top-0 z-50 flex items-center justify-between px-8 py-4"
        style={{
          background: "#0D1B2A",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <Logo size="sm" />
        <button
          onClick={onBack}
          className="text-sm font-sans flex items-center gap-2 transition-opacity hover:opacity-80"
          style={{ color: "rgba(255,255,255,0.5)" }}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M10 12L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back
        </button>
      </header>

      <main className="flex-1 px-4 py-10 max-w-2xl mx-auto w-full">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <span
              className="text-xs font-semibold font-sans px-2 py-1 rounded-md"
              style={{ background: "rgba(232,168,56,0.15)", color: "#E8A838" }}
            >
              Step 1 of 3
            </span>
          </div>
          <h1 className="text-2xl font-bold font-sans mb-2" style={{ color: "#FFFFFF" }}>
            Tell us about your organisation
          </h1>
          <p className="text-sm font-sans" style={{ color: "rgba(255,255,255,0.5)" }}>
            This information tailors the questionnaire and maps your obligations under EU Regulation 2024/1689.
          </p>
        </div>

        <div className="space-y-8">
          <div>
            <label className="block text-sm font-semibold font-sans mb-1" style={{ color: "rgba(255,255,255,0.8)" }}>
              Company / Organisation Name <span style={{ color: "rgba(255,255,255,0.35)", fontWeight: 400 }}>(optional)</span>
            </label>
            <p className="text-xs font-sans mb-2" style={{ color: "rgba(255,255,255,0.35)" }}>
              Used only to personalise your PDF report. Never shared or stored publicly.
            </p>
            <input
              type="text"
              placeholder="e.g. Acme Technologies GmbH (or leave blank)"
              value={form.company_name}
              onChange={(e) => setForm((p) => ({ ...p, company_name: e.target.value }))}
              className="w-full px-4 py-3 rounded-xl text-sm font-sans transition-all outline-none"
              style={{
                background: "rgba(255,255,255,0.05)",
                border: errors.company_name ? "1px solid #DC2626" : "1px solid rgba(255,255,255,0.1)",
                color: "#FFFFFF",
              }}
            />
            {errors.company_name && (
              <p className="mt-1 text-xs" style={{ color: "#DC2626" }}>{errors.company_name}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold font-sans mb-3" style={{ color: "rgba(255,255,255,0.8)" }}>
              Primary Sector
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SECTORS.map((s) => (
                <button
                  key={s.value}
                  onClick={() => setForm((p) => ({ ...p, sector: s.value }))}
                  className="text-left p-3 rounded-xl transition-all"
                  style={{
                    background: form.sector === s.value ? "rgba(232,168,56,0.12)" : "rgba(255,255,255,0.03)",
                    border: form.sector === s.value ? "1px solid rgba(232,168,56,0.5)" : "1px solid rgba(255,255,255,0.07)",
                  }}
                >
                  <div className="text-sm font-semibold font-sans" style={{ color: form.sector === s.value ? "#E8A838" : "rgba(255,255,255,0.85)" }}>
                    {s.label}
                  </div>
                  <div className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>
                    {s.description}
                  </div>
                </button>
              ))}
            </div>
            {errors.sector && (
              <p className="mt-1 text-xs" style={{ color: "#DC2626" }}>{errors.sector}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold font-sans mb-3" style={{ color: "rgba(255,255,255,0.8)" }}>
              Company Size
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SIZES.map((s) => (
                <button
                  key={s.value}
                  onClick={() => setForm((p) => ({ ...p, company_size: s.value }))}
                  className="text-left p-3 rounded-xl transition-all"
                  style={{
                    background: form.company_size === s.value ? "rgba(232,168,56,0.12)" : "rgba(255,255,255,0.03)",
                    border: form.company_size === s.value ? "1px solid rgba(232,168,56,0.5)" : "1px solid rgba(255,255,255,0.07)",
                  }}
                >
                  <div className="text-sm font-semibold font-sans" style={{ color: form.company_size === s.value ? "#E8A838" : "rgba(255,255,255,0.85)" }}>
                    {s.label}
                  </div>
                  <div className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>
                    {s.description}
                  </div>
                </button>
              ))}
            </div>
            {errors.company_size && (
              <p className="mt-1 text-xs" style={{ color: "#DC2626" }}>{errors.company_size}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold font-sans mb-3" style={{ color: "rgba(255,255,255,0.8)" }}>
              Operating Geography
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {GEOGRAPHIES.map((g) => (
                <button
                  key={g.value}
                  onClick={() => setForm((p) => ({ ...p, geography: g.value }))}
                  className="text-left p-3 rounded-xl transition-all"
                  style={{
                    background: form.geography === g.value ? "rgba(232,168,56,0.12)" : "rgba(255,255,255,0.03)",
                    border: form.geography === g.value ? "1px solid rgba(232,168,56,0.5)" : "1px solid rgba(255,255,255,0.07)",
                  }}
                >
                  <div className="text-sm font-semibold font-sans" style={{ color: form.geography === g.value ? "#E8A838" : "rgba(255,255,255,0.85)" }}>
                    {g.label}
                  </div>
                  <div className="text-xs font-sans mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>
                    {g.description}
                  </div>
                </button>
              ))}
            </div>
            {errors.geography && (
              <p className="mt-1 text-xs" style={{ color: "#DC2626" }}>{errors.geography}</p>
            )}
          </div>
        </div>

        <div className="mt-10 flex justify-end">
          <button
            onClick={handleSubmit}
            className="inline-flex items-center gap-3 px-8 py-3 rounded-xl font-sans font-semibold text-base transition-all hover:scale-105"
            style={{
              background: "#E8A838",
              color: "#0D1B2A",
              boxShadow: "0 4px 20px rgba(232,168,56,0.3)",
            }}
          >
            Continue to Assessment
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M4 9H14M14 9L9.5 4.5M14 9L9.5 13.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </main>

      <Footer />
    </div>
  );
}
