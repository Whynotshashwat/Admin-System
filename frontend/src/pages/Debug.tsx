import { useState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { isSupabaseConfigured } from "@/lib/supabase";

export const Debug = () => {
  const [logs, setLogs] = useState<string[]>([]);
  const [supabaseStatus, setSupabaseStatus] = useState<string>("checking...");
  const [envStatus, setEnvStatus] = useState<string>("checking...");

  const log = (msg: string) => {
    const entry = `[${new Date().toLocaleTimeString()}] ${msg}`;
    setLogs((prev) => [...prev, entry]);
    console.log(entry);
  };

  useEffect(() => {
    log("=== DEBUG PAGE MOUNTED ===");

    // Log environment variables (safely)
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    setEnvStatus(
      `VITE_SUPABASE_URL: ${url ? "SET (" + url + ")" : "NOT SET"}\nVITE_SUPABASE_ANON_KEY: ${key ? "SET (starts with " + key.substring(0, 20) + ")" : "NOT SET"}`
    );
    log(`Env URL: ${url || "NOT SET"}`);
    log(`Env Key: ${key ? key.substring(0, 20) + "..." : "NOT SET"}`);

    // Test Supabase connection
    setSupabaseStatus("Testing connection...");
    try {
      if (!isSupabaseConfigured) {
        setSupabaseStatus("NOT CONFIGURED - env vars missing");
        log("Supabase NOT configured");
      } else {
        log("Supabase configured, testing auth...");
        // Just test that the client object exists, don't make API calls
        setSupabaseStatus("CLIENT CREATED - config OK");
        log("Supabase client created successfully");
      }
    } catch (err: any) {
      setSupabaseStatus("ERROR: " + err.message);
      log("Supabase error: " + err.message);
    }

    log("=== DEBUG PAGE READY ===");
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <Card padded={false} className="w-full max-w-2xl shadow-lg">
        <div className="p-8">
          <h1 className="text-2xl font-semibold serif text-fg mb-6">
            Debug Page
          </h1>

          <div className="mb-6">
            <h2 className="text-lg font-medium text-fg mb-3">Environment</h2>
            <div className="bg-surface-muted rounded p-4 text-sm font-mono text-fg whitespace-pre-wrap">
              {envStatus}
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-lg font-medium text-fg mb-3">Supabase Status</h2>
            <div className={`p-3 rounded ${supabaseStatus.includes("ERROR") || supabaseStatus.includes("NOT") ? "bg-state-danger-soft text-state-danger border border-state-danger-border" : "bg-state-success-soft text-state-success border border-state-success-border"}`}>
              {supabaseStatus}
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-lg font-medium text-fg mb-3">Console Logs</h2>
            <div className="bg-slate-900 text-green-400 rounded p-4 text-xs font-mono h-48 overflow-y-auto whitespace-pre-wrap">
              {logs.join("\n")}
            </div>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => window.location.href = "/login"}>
              Go to Login
            </Button>
            <Button onClick={() => window.location.reload()}>
              Refresh
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default Debug;
