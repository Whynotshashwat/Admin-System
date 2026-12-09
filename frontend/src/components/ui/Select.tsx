import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helper?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, helper, id, children, ...props }, ref) => {
    const selectId = id || React.useId();
    const describedBy = error
      ? `${selectId}-error`
      : helper
        ? `${selectId}-helper`
        : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-sm font-medium text-slate-700"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <select
            id={selectId}
            ref={ref}
            className={cn(
              "h-10 w-full appearance-none rounded-md border border-slate-300 bg-white px-3 pr-9 text-sm text-slate-900 shadow-xs",
              "transition-colors duration-150",
              "hover:border-slate-400",
              "focus:border-primary-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
              "disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500",
              error &&
                "border-danger-500 focus:border-danger-500 focus-visible:ring-danger-500/30",
              className
            )}
            {...props}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={describedBy}
          >
            {children}
          </select>
          <ChevronDown
            className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
        </div>
        {error && (
          <p id={`${selectId}-error`} className="text-xs text-danger-600" role="alert">
            {error}
          </p>
        )}
        {helper && !error && (
          <p id={`${selectId}-helper`} className="text-xs text-slate-500">
            {helper}
          </p>
        )}
      </div>
    );
  }
);
Select.displayName = "Select";
