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
    return (
      <div className="space-y-1" style={{ display: "contents" }}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-slate-700"
          >
            {label}
          </label>
        )}
        <div className="flex items-center">
          {leftIcon && (
            <div className="flex items-center text-slate-400 mr-2">
              {leftIcon}
            </div>
          )}
          <input
            id={inputId}
            className={cn(
              "block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:border-primary-500 sm:text-sm disabled:bg-slate-100 disabled:cursor-not-allowed pl-8",
              leftIcon && "pl-10",
              error && "border-danger-500 focus-visible:ring-danger-500 focus-visible:border-danger-500",
              className
            )}
            ref={ref}
            {...props}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? `${inputId}-error` : helper ? `${inputId}-helper` : undefined}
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
