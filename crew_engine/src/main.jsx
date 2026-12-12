import React from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { LangProvider } from "./i18n.jsx";
import { ToastProvider } from "./components/ui.jsx";
import { useRoute } from "./lib.js";
import Home from "./pages/Home.jsx";
import Join from "./pages/Join.jsx";
import Me from "./pages/Me.jsx";
import Stage from "./pages/Stage.jsx";
import Admin from "./pages/Admin.jsx";

function App() {
  const { path, search } = useRoute();
  const ref = new URLSearchParams(search).get("ref");
  if (path.startsWith("/j/")) return <Join code={decodeURIComponent(path.slice(3)).toUpperCase()} />;
  if (path === "/join" || ref) return <Join code={(ref || "").toUpperCase()} />;
  if (path === "/me") return <Me />;
  if (path === "/stage") return <Stage />;
  if (path === "/admin") return <Admin />;
  return <Home />;
}

createRoot(document.getElementById("root")).render(
  <LangProvider>
    <ToastProvider>
      <App />
    </ToastProvider>
  </LangProvider>,
);
