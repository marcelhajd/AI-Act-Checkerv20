interface LogoProps {
  size?: "sm" | "md" | "lg";
}

const sizeMap = {
  sm: { height: "32px", tagline: "text-xs" },
  md: { height: "44px", tagline: "text-sm" },
  lg: { height: "60px", tagline: "text-base" },
};

export function Logo({ size = "md" }: LogoProps) {
  const s = sizeMap[size];

  return (
    <div className="flex flex-col items-center gap-2">
      <img
        src="/lexratio-logo.png"
        alt="LexRatio"
        style={{ height: s.height, width: "auto", objectFit: "contain" }}
      />
      <div
        className={`${s.tagline} font-sans tracking-widest uppercase`}
        style={{ color: "#E8A838", opacity: 0.85, letterSpacing: "0.15em" }}
      >
        Legal Intelligence, Engineered.
      </div>
    </div>
  );
}
