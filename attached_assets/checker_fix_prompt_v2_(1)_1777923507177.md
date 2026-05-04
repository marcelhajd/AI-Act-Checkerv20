# AI Act Checker v2.0 — Full Fix Prompt

Apply all of the following fixes to the existing project. Do not rebuild or restructure the app. Do not change the number or order of questions. Only make the specific changes listed below.

---

## Fix 1 — `src/lib/rules.ts` — Limited risk rules must fire independently of high-risk classification (CRITICAL)

Currently `RISK-L01`, `RISK-L02`, `RISK-L03`, and `RISK-L04` are inside an `if (risk_category === "minimal")` block. This means a high-risk system that also has transparency or GPAI obligations never gets those rules flagged. These obligations apply independently under Article 50 and Title V regardless of risk level.

Find the entire block:
```ts
if (risk_category === "minimal") {
  if (transparency === "no" && aiFunction !== "automated_decision") { ... }
  if (aiFunction === "content_generation") { ... }
  if (gpai === "yes") { ... }
  if (intake.sector === "marketing" && ...) { ... }
}

if (risk_category === "minimal") {
  rules.push({ rule_id: "RISK-M01", ... });
}
```

Replace with:

```ts
// Limited risk rules apply independently — even for high-risk systems
if (transparency === "no" && aiFunction !== "automated_decision") {
  rules.push({
    rule_id: "RISK-L01",
    description: "System interacts with users but does not disclose AI interaction.",
    article_ref: "Article 50, EU AI Act (Regulation 2024/1689)",
    outcome: "LIMITED RISK — transparency obligations apply. Users must be informed they are interacting with an AI system.",
  });
  if (risk_category === "minimal") risk_category = "limited";
}

if (aiFunction === "content_generation") {
  rules.push({
    rule_id: "RISK-L02",
    description: "System generates synthetic content (text, images, audio, or video).",
    article_ref: "Article 50(2–4), EU AI Act (Regulation 2024/1689)",
    outcome: "LIMITED RISK — content generation systems must label AI-generated outputs in a machine-readable format.",
  });
  if (risk_category === "minimal") risk_category = "limited";
}

if (gpai === "yes") {
  rules.push({
    rule_id: "RISK-L03",
    description: "System is identified as a general-purpose AI (GPAI) model made available to third parties.",
    article_ref: "Articles 51–56, EU AI Act (Regulation 2024/1689)",
    outcome: "LIMITED RISK (GPAI) — Title V GPAI obligations apply, including technical documentation, copyright policy, and usage guidance.",
  });
  if (risk_category === "minimal") risk_category = "limited";
}

if (
  intake.sector === "marketing" &&
  (aiFunction === "monitoring" || aiFunction === "content_generation" || aiFunction === "recommendation")
) {
  rules.push({
    rule_id: "RISK-L04",
    description: "System operates in marketing and performs monitoring, content generation, or profiling-adjacent recommendation.",
    article_ref: "Article 50, EU AI Act (Regulation 2024/1689)",
    outcome: "LIMITED RISK — transparency obligations apply. Users must be informed of AI interaction. Review Article 50 requirements.",
  });
  if (risk_category === "minimal") risk_category = "limited";
}

if (risk_category === "minimal") {
  rules.push({
    rule_id: "RISK-M01",
    description: "No high-risk, limited-risk, or prohibited indicators detected.",
    article_ref: "Recital 48, EU AI Act (Regulation 2024/1689)",
    outcome: "MINIMAL RISK — no mandatory obligations under the AI Act. Voluntary code of conduct is recommended.",
  });
}
```

---

## Fix 2 — `src/lib/pdfExport.ts` — Remove double PDF open (download + new tab)

Find the section at the end of `generatePDFReport` that handles output. It currently calls both `link.click()` (download) and `window.open()` (new tab). Remove the `setTimeout` block that opens the new tab entirely.

Find and delete this entire block:
```ts
// Fallback: open in new tab (browser PDF viewer → native save)
setTimeout(() => {
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}, 200);
```

Replace the entire output section with just:
```ts
const link = document.createElement("a");
link.href = url;
link.download = filename;
link.style.cssText = "position:fixed;top:-9999px;left:-9999px";
document.body.appendChild(link);
link.click();
document.body.removeChild(link);
setTimeout(() => URL.revokeObjectURL(url), 30_000);
```

---

## Fix 3 — `src/components/EmailCaptureModal.tsx` — Add loading state on confirm button

Find the confirm button inside `EmailCaptureModal`:
```tsx
<button
  onClick={handleConfirm}
  style={{ ... }}
>
  Download PDF Report →
</button>
```

Replace with:

```tsx
const [loading, setLoading] = useState(false);
```

Add this state declaration at the top of the component alongside the existing `useState` declarations.

Then replace the `handleConfirm` function with:
```tsx
const handleConfirm = () => {
  if (!email.trim() || !isValidEmail(email)) {
    setError("Please enter a valid email address.");
    return;
  }
  if (!consent) {
    setError("Please confirm your consent to continue.");
    return;
  }
  setError("");
  setLoading(true);
  onConfirm(email.trim());
};
```

Then replace the confirm button JSX with:
```tsx
<button
  onClick={handleConfirm}
  disabled={loading}
  style={{
    flex: 2,
    padding: "0.75rem",
    borderRadius: "10px",
    background: loading ? "rgba(232,168,56,0.6)" : "#E8A838",
    border: "none",
    color: "#0D1B2A",
    fontFamily: "Inter, sans-serif",
    fontSize: "0.875rem",
    fontWeight: 700,
    cursor: loading ? "not-allowed" : "pointer",
    boxShadow: loading ? "none" : "0 4px 16px rgba(232,168,56,0.3)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.5rem",
  }}
>
  {loading ? (
    <>
      <svg
        width="14" height="14" viewBox="0 0 14 14" fill="none"
        style={{ animation: "spin 0.8s linear infinite" }}
      >
        <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="26" strokeDashoffset="9" />
      </svg>
      Preparing PDF…
    </>
  ) : (
    "Download PDF Report →"
  )}
</button>
```

Also add this CSS animation to `src/index.css` if not already present:
```css
@keyframes spin {
  to { transform: rotate(360deg); }
}
```

---

## Fix 4 — `src/lib/rules.ts` — Unsure answers should partially count toward confidence

Find the `computeConfidence` function:
```ts
const answered = keyQuestions.filter((q) => {
  const val = getAnswer(answers, q);
  return val !== "" && val !== "unsure";
});
return Math.round((answered.length / keyQuestions.length) * 100);
```

Replace with:
```ts
let score = 0;
for (const q of keyQuestions) {
  const val = getAnswer(answers, q);
  if (val !== "" && val !== "unsure") score += 1;
  else if (val === "unsure") score += 0.5;
}
return Math.round((score / keyQuestions.length) * 100);
```

---

## Fix 5 — `src/lib/pdfExport.ts` — Sanitise company name in PDF filename

Find:
```ts
const filename = `LexRatio_EU_AI_Act_${(result.intake.company_name || "Report").replace(/\s+/g, "_")}_${generatedAt.toISOString().split("T")[0]}.pdf`;
```

Replace with:
```ts
const safeName = (result.intake.company_name || "Report")
  .replace(/[^a-zA-Z0-9_\-]/g, "_")
  .replace(/_+/g, "_")
  .slice(0, 50);
const filename = `LexRatio_EU_AI_Act_${safeName}_${generatedAt.toISOString().split("T")[0]}.pdf`;
```

---

## Fix 6 — `src/lib/pdfExport.ts` — Make CTA link clickable in PDF

Find the CTA section that renders the consultation URL as plain text:
```ts
doc.text("Book a Compliance Consultation: https://lexratio.eu/contact", MARGIN + 5, y + 17);
```

Replace with:
```ts
const ctaText = "Book a Compliance Consultation: lexratio.eu/contact";
doc.text(ctaText, MARGIN + 5, y + 17);
doc.link(MARGIN + 5, y + 13, doc.getTextWidth(ctaText), 6, {
  url: "https://lexratio.eu/contact",
});
```

---

## Fix 7 — `src/components/ResultsScreen.tsx` — Edit Answers returns to last answered question

Find the `onBackToQuestionnaire` prop being passed to `QuestionnaireScreen`. Currently the questionnaire always starts at question index 0.

In `src/components/QuestionnaireScreen.tsx`, find:
```ts
const [currentIndex, setCurrentIndex] = useState(0);
```

Replace with:
```ts
const lastAnsweredIndex = Math.max(
  0,
  getVisibleQuestions(initialAnswers).findIndex((q) =>
    !initialAnswers.find((a) => a.question_id === q.id)
  ) - 1
);
const [currentIndex, setCurrentIndex] = useState(
  lastAnsweredIndex >= 0 ? lastAnsweredIndex : getVisibleQuestions(initialAnswers).length - 1
);
```

This means when a user clicks "Edit Answers", they land on the last question they answered rather than starting from question 1.

---

## Fix 8 — `src/data/questions.ts` — Add character limit and counter to use_case_summary

Find the `use_case_summary` question in `QUESTIONS`. It has `type: "text"`. In `src/components/QuestionnaireScreen.tsx`, find the textarea rendering block:

```tsx
{currentQuestion.type === "text" && (
  <textarea
    rows={4}
    placeholder="Type your answer here..."
    value={textValue || currentAnswer}
    onChange={(e) => handleTextChange(e.target.value)}
    ...
  />
)}
```

Replace with:
```tsx
{currentQuestion.type === "text" && (
  <div style={{ position: "relative" }}>
    <textarea
      rows={4}
      placeholder="Type your answer here…"
      value={textValue || currentAnswer}
      maxLength={500}
      onChange={(e) => handleTextChange(e.target.value)}
      className="w-full px-4 py-3 rounded-xl text-sm font-sans resize-none outline-none transition-all"
      style={{
        background: "rgba(255,255,255,0.05)",
        border: "1px solid rgba(255,255,255,0.1)",
        color: "#FFFFFF",
        paddingBottom: "2rem",
      }}
    />
    <div
      style={{
        position: "absolute",
        bottom: "0.5rem",
        right: "0.75rem",
        fontSize: "0.7rem",
        color: (textValue || currentAnswer).length > 450
          ? "#F59E0B"
          : "rgba(255,255,255,0.3)",
        fontFamily: "Inter, sans-serif",
      }}
    >
      {(textValue || currentAnswer).length} / 500
    </div>
  </div>
)}
```

---

## After all fixes are applied

1. Run the project and confirm it compiles without TypeScript errors.
2. Complete a full test assessment and verify:
   - A high-risk system also shows Article 50 transparency rules if transparency is "No"
   - A GPAI system shows Title V rules even if already classified as High Risk
   - Clicking "Download PDF Report" opens the email modal correctly
   - After entering email and clicking confirm, the button shows "Preparing PDF…" loading state
   - PDF downloads once only — no new tab opens
   - PDF filename with special characters in company name generates safely
   - PDF CTA link is clickable in the downloaded file
   - Clicking "Edit Answers" in results returns to the last answered question, not question 1
   - The use_case_summary textarea shows a character counter and stops at 500 characters
   - Confidence score gives partial credit for "unsure" answers
3. Republish the checker project after all fixes are confirmed working.
