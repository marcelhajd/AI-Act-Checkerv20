export function Footer() {
  return (
    <footer
      className="w-full py-4 px-6 text-center text-xs"
      style={{
        background: "#0D1B2A",
        color: "rgba(255,255,255,0.45)",
        borderTop: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      © LexRatio |{" "}
      <a
        href="https://lexratio.eu"
        target="_blank"
        rel="noopener noreferrer"
        style={{ color: "#E8A838", textDecoration: "none" }}
        className="hover:underline"
      >
        lexratio.eu
      </a>{" "}
      | This tool does not constitute legal advice.
    </footer>
  );
}
