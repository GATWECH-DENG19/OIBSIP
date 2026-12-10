import React from "react";
import ReactDOM from "react-dom/client";
import App, { API_BASE_URL } from "./App";
import { LocalizationProvider } from "./localization/LocalizationProvider";
import "./styles.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root was not found in index.html.");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <LocalizationProvider apiBaseUrl={API_BASE_URL}>
      <App />
    </LocalizationProvider>
  </React.StrictMode>
);