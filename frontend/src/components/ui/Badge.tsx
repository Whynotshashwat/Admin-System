import * as React from "react";

import { cn } from "@/lib/utils";

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "outline";
}

const badgeVariants = {
  default: "bg-surface-muted text-fg border-line",
  success: "bg-state-success-soft text-state-success border-state-success-border",
  warning: "bg-state-warning-soft text-state-warning border-state-warning-border",
  danger: "bg-state-danger-soft text-state-danger border-state-danger-border",
  info: "bg-state-primary-soft text-state-primary border-state-primary-border",
  outline: "bg-surface-raised text-fg-muted border-line-strong",
};

export const Badge = React.forwardRef<
  HTMLSpanElement,
  BadgeProps
>(({ className, variant = "default", ...props }, ref) => {
  return (
    <span
      ref={ref}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-2xs font-semibold tracking-wide",
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
});
Badge.displayName = "Badge";
