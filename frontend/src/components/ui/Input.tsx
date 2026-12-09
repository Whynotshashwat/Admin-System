import * as React from "react";

import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helper?: string;
  leftIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helper, leftIcon, id, ...props }, ref) => {
    const inputId = id || React.useId();
    const describedBy = error
      ? `${inputId}-error`
      : helper
        ? `${inputId}-helper`
        : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-slate-700"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
              {leftIcon}
            </span>
          )}
          <input
            id={inputId}
            ref={ref}
            className={cn(
              "h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-xs",
              "placeholder:text-slate-400 transition-colors duration-150",
              "hover:border-slate-400",
              "focus:border-primary-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
              "disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500",
              leftIcon && "pl-10",
              error &&
                "border-danger-500 focus:border-danger-500 focus-visible:ring-danger-500/30",
              className
            )}
            {...props}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={describedBy}
          />
        </div>
        {error && (
          <p id={`${inputId}-error`} className="text-xs text-danger-600" role="alert">
            {error}
          </p>
        )}
        {helper && !error && (
          <p id={`${inputId}-helper`} className="text-xs text-slate-500">
            {helper}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";
