export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizes = {
    sm: { text: "text-xl", tagline: "text-xs" },
    md: { text: "text-3xl", tagline: "text-sm" },
    lg: { text: "text-5xl", tagline: "text-base" },
  };
  const s = sizes[size];

  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`font-serif font-bold tracking-tight ${s.text}`}>
        <span style={{ color: "#E8A838" }}>Lex</span>
        <span className="text-white">Ratio</span>
      </div>
      <div
        className={`${s.tagline} font-sans tracking-widest uppercase`}
        style={{ color: "#E8A838", opacity: 0.85, letterSpacing: "0.15em" }}
      >
        Legal Intelligence, Engineered.
      </div>
    </div>
  );
}
