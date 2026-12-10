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
            className="block text-sm font-medium text-fg"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <select
            id={selectId}
            ref={ref}
            className={cn(
              "h-10 w-full appearance-none rounded-md border border-line-strong bg-field px-3 pr-9 text-sm text-fg shadow-xs",
              "transition-colors duration-150",
              "hover:border-line-strong",
              "focus:border-state-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-state-primary/40",
              "disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-fg-subtle",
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
            className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-fg-faint"
            aria-hidden="true"
          />
        </div>
        {error && (
          <p id={`${selectId}-error`} className="text-xs text-state-danger" role="alert">
            {error}
          </p>
        )}
        {helper && !error && (
          <p id={`${selectId}-helper`} className="text-xs text-fg-subtle">
            {helper}
          </p>
        )}
      </div>
    );
  }
);
Select.displayName = "Select";
