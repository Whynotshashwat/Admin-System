import * as React from "react";

import { cn } from "@/lib/utils";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helper?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helper, id, ...props }, ref) => {
    const textareaId = id || React.useId();
    const describedBy = error
      ? `${textareaId}-error`
      : helper
        ? `${textareaId}-helper`
        : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-sm font-medium text-slate-700"
          >
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          ref={ref}
          className={cn(
            "min-h-[120px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs",
            "placeholder:text-slate-400 transition-colors duration-150",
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
        />
        {error && (
          <p
            id={`${textareaId}-error`}
            className="text-xs text-danger-600"
            role="alert"
          >
            {error}
          </p>
        )}
        {helper && !error && (
          <p id={`${textareaId}-helper`} className="text-xs text-slate-500">
            {helper}
          </p>
        )}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";
