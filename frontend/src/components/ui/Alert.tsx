import * as React from "react";

import { cn } from "@/lib/utils";

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "info" | "success" | "warning" | "danger";
  title?: string;
}

const alertVariants = {
  info: "bg-state-primary-soft border-state-primary-border text-state-primary",
  success: "bg-state-success-soft border-state-success-border text-state-success",
  warning: "bg-state-warning-soft border-state-warning-border text-state-warning",
  danger: "bg-state-danger-soft border-state-danger-border text-state-danger",
};

export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, variant = "info", title, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        role="alert"
        className={cn(
          "rounded-lg border p-3.5 text-sm",
          alertVariants[variant],
          className
        )}
        {...props}
      >
        {title && <p className="mb-0.5 font-semibold">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    );
  }
);
Alert.displayName = "Alert";
