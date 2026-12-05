export const Loading = () => (
  <div
    className="flex flex-col items-center justify-center py-12"
    aria-label="Loading"
  >
    <div
      className="w-10 h-10 border-4 border-slate-200 border-t-primary-900 rounded-full animate-[spin_1s_linear_infinite]"
      role="status"
      aria-label="Loading"
    ></div>
    <p className="mt-4 text-sm text-slate-500">Loading</p>
  </div>
);

export const LoadingInline = () => (
  <span className="flex items-center gap-2 text-slate-500 text-sm">
    <div
      className="w-3 h-3 border-2 border-slate-200 border-t-primary-600 rounded-full animate-[spin_1s_linear_infinite]"
      role="status"
    ></div>
    Loading…
  </span>
);
