// TEMPORARY BARE-BONES TEST — isolate the white screen issue
import React from "react";
import ReactDOM from "react-dom/client";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <div
    style={{
      color: "#ef4444",
      fontSize: "32px",
      fontFamily: "system-ui, sans-serif",
      padding: "60px",
      textAlign: "center",
      background: "#f8fafc",
      minHeight: "100vh",
    }}
  >
    <h1>REACT IS WORKING</h1>
    <p>If you see this, the build and deploy pipeline is working.</p>
    <p>Open browser DevTools → Console to check for errors.</p>
  </div>
);
