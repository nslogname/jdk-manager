import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/global.css";
import "./i18n";

document.documentElement.setAttribute("data-theme", "dark");

// Only macOS uses the overlay title bar (traffic lights over the status bar);
// Windows / Linux keep the native title bar, so no extra left padding there.
document.documentElement.setAttribute(
  "data-platform",
  navigator.userAgent.includes("Mac") ? "macos" : "other",
);

// Disable browser right-click context menu for native app feel
document.addEventListener("contextmenu", (e) => e.preventDefault());

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
