import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, GraduationCap, Printer } from "lucide-react";
import { Button } from "@/components/ui";
import type { CollegeSettings } from "@/lib/documents";

interface DocumentShellProps {
  backTo: string;
  backLabel?: string;
  documentLabel: string;
  documentNo: string;
  college: CollegeSettings;
  status?: ReactNode;
  children: ReactNode;
}

/**
 * Paper-first A4 document. Deliberately light-only: a receipt must look the
 * same on screen, in dark mode, and on a printed page.
 */
export const DocumentShell = ({
  backTo,
  backLabel = "Back",
  documentLabel,
  documentNo,
  college,
  status,
  children,
}: DocumentShellProps) => (
  <div className="doc-page min-h-screen bg-slate-200 py-6 text-slate-900 [color-scheme:light] print:min-h-0 print:bg-white print:py-0">
    <div className="no-print mx-auto mb-4 flex w-full max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4">
      <Link
        to={backTo}
        className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-300/60 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {backLabel}
      </Link>
      <div className="flex items-center gap-2">
        <span className="hidden rounded-full border border-slate-400 px-2.5 py-1 text-2xs font-semibold uppercase tracking-widest text-slate-600 sm:inline">
          A4 preview
        </span>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print / Save PDF
        </Button>
      </div>
    </div>

    <article className="doc-sheet mx-auto w-full max-w-[210mm] bg-white p-6 shadow-xl ring-1 ring-slate-900/10 sm:p-10 print:max-w-none print:bg-white print:p-0 print:shadow-none print:ring-0">
      <header className="flex flex-wrap items-start justify-between gap-5 border-b-2 border-slate-900 pb-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold leading-tight tracking-tight text-slate-900 sm:text-xl">
              {college.name}
            </p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-600">
              {college.address}
            </p>
            <p className="text-xs text-slate-600">
              {college.phone} · {college.email}
            </p>
          </div>
        </div>
        <div className="ml-auto text-right">
          <p className="text-2xs font-semibold uppercase tracking-[0.22em] text-slate-500">
            {documentLabel}
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
            {documentNo}
          </p>
          {status && <div className="mt-2 flex justify-end">{status}</div>}
        </div>
      </header>

      <div className="mt-6">{children}</div>

      <footer className="doc-break-avoid mt-10 border-t border-slate-300 pt-4 text-2xs leading-relaxed text-slate-500">
        <p>{college.footer}</p>
        <p className="mt-1">{college.website}</p>
      </footer>
    </article>
  </div>
);

export const DocumentStatus = ({
  status,
  tone = "paid",
}: {
  status: string;
  tone?: "paid" | "pending" | "neutral";
}) => {
  const tones = {
    paid: "border-emerald-600 text-emerald-700",
    pending: "border-amber-600 text-amber-700",
    neutral: "border-slate-500 text-slate-600",
  };
  return (
    <span
      className={`inline-block rotate-[-2deg] rounded border-2 px-3 py-1 text-2xs font-bold uppercase tracking-[0.18em] ${tones[tone]}`}
    >
      {status}
    </span>
  );
};
