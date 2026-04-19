interface LogoProps {
  size?: "sm" | "md" | "lg";
}

const sizeMap = {
  sm: { fontSize: "1.75rem", tagline: "text-xs", gap: "2px" },
  md: { fontSize: "2.6rem", tagline: "text-xs", gap: "4px" },
  lg: { fontSize: "3.8rem", tagline: "text-sm", gap: "6px" },
};

export function Logo({ size = "md" }: LogoProps) {
  const s = sizeMap[size];

  return (
    <div className="flex flex-col items-center" style={{ gap: s.gap }}>
      <div
        style={{
          fontFamily: "'Cormorant Garamond', 'Cormorant', 'Playfair Display', Georgia, serif",
          fontSize: s.fontSize,
          fontWeight: 700,
          lineHeight: 1,
          letterSpacing: "0.02em",
        }}
      >
        <span style={{ color: "#FFFFFF" }}>Lex</span>
        <span style={{ color: "#E8A838" }}>Ratio</span>
      </div>
      <div
        className={`${s.tagline} font-sans uppercase tracking-widest`}
        style={{ color: "rgba(232,168,56,0.75)", letterSpacing: "0.18em" }}
      >
        Legal Intelligence, Engineered.
      </div>
    </div>
  );
}
