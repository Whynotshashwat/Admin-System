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
            className="block text-sm font-medium text-fg"
          >
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          ref={ref}
          className={cn(
            "min-h-[120px] w-full rounded-md border border-line-strong bg-field px-3 py-2 text-sm text-fg shadow-xs",
            "placeholder:text-fg-faint transition-colors duration-150",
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
        />
        {error && (
          <p
            id={`${textareaId}-error`}
            className="text-xs text-state-danger"
            role="alert"
          >
            {error}
          </p>
        )}
        {helper && !error && (
          <p id={`${textareaId}-helper`} className="text-xs text-fg-subtle">
            {helper}
          </p>
        )}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";
