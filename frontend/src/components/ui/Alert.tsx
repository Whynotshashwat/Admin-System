import * as React from "react";

import { cn } from "@/lib/utils";

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "info" | "success" | "warning" | "danger";
  title?: string;
}

const alertVariants = {
  info: "bg-primary-50 border-primary-100 text-primary-800",
  success: "bg-success-50 border-success-100 text-success-800",
  warning: "bg-warning-50 border-warning-100 text-warning-800",
  danger: "bg-danger-50 border-danger-100 text-danger-800",
};

export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, variant = "info", title, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        role="alert"
        className={cn(
          "rounded-md border p-4 text-sm flex items-start gap-3",
          alertVariants[variant],
          className
        )}
        {...props}
      >
        {title && (
          <h4 className="font-semibold text-sm">{title}</h4>
        )}
        {children}
      </div>
    );
  }
);
Alert.displayName = "Alert";
