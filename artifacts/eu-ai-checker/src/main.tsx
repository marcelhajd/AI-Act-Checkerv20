import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <>
    <App />
    <Toaster
      position="bottom-right"
      toastOptions={{
        style: {
          background: "#0D1B2A",
          border: "1px solid rgba(232,168,56,0.3)",
          color: "#FFFFFF",
          fontFamily: "var(--font-sans, sans-serif)",
        },
      }}
    />
  </>
);
