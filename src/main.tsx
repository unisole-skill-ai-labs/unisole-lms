import React from "react";
import ReactDOM from "react-dom/client";
import { AppProviders } from "./app/providers";
import { initAnalytics } from "./lib/analytics";
import App from "./App";
import "./index.css";

initAnalytics();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </React.StrictMode>
);


