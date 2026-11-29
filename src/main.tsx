import { isTauri } from "@tauri-apps/api/core";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { tauriSgtClient } from "./services/tauriSgtClient";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App client={isTauri() ? tauriSgtClient : undefined} />
  </React.StrictMode>,
);
