import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { NoticesProvider } from "@/context/NoticesContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { AppRoutes } from "@/routes";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import "./index.css";

// Global error handler to catch uncaught errors
window.addEventListener("error", (event) => {
  console.error("GLOBAL ERROR:", event.message, event.filename, event.lineno);
});

window.addEventListener("unhandledrejection", (event) => {
  console.error("UNHANDLED REJECTION:", event.reason);
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <NoticesProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </NoticesProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
