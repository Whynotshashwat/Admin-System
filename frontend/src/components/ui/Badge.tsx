import * as React from "react";

import { cn } from "@/lib/utils";

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "outline";
}

const badgeVariants = {
  default: "bg-slate-100 text-slate-700 border border-slate-200",
  success: "bg-success-50 text-success-600 border border-success-100",
  warning: "bg-warning-50 text-warning-700 border border-warning-100",
  danger: "bg-danger-50 text-danger-600 border border-danger-100",
  info: "bg-primary-50 text-primary-700 border border-primary-100",
  outline: "border border-slate-200 text-slate-600 bg-transparent",
};

export const Badge = React.forwardRef<
  HTMLSpanElement,
  BadgeProps
>(({ className, variant = "default", ...props }, ref) => {
  return (
    <span
      ref={ref}
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
});
Badge.displayName = "Badge";
