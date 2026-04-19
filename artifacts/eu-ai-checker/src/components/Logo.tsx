interface LogoProps {
  size?: "sm" | "md" | "lg";
}

const sizeMap = {
  sm: { fontSize: "1.6rem", tagline: "text-xs", gap: "2px" },
  md: { fontSize: "2.4rem", tagline: "text-xs", gap: "3px" },
  lg: { fontSize: "3.6rem", tagline: "text-sm", gap: "5px" },
};

export function Logo({ size = "md" }: LogoProps) {
  const s = sizeMap[size];

  return (
    <div className="flex flex-col items-center" style={{ gap: s.gap }}>
      <div
        style={{
          fontFamily: "'Playfair Display', Georgia, serif",
          fontSize: s.fontSize,
          fontWeight: 700,
          lineHeight: 1,
          letterSpacing: "0.01em",
        }}
      >
        <span style={{ color: "#E8A838" }}>Lex</span>
        <span style={{ color: "#FFFFFF" }}>Ratio</span>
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
