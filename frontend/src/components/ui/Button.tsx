import * as React from "react";

import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon" | "icon-sm";
  asChild?: boolean;
}

function buttonBase() {
  return [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium",
    "transition-colors duration-150 ease-out-soft",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
    "disabled:pointer-events-none disabled:opacity-60",
  ].join(" ");
}

function variantStyles(variant: ButtonProps["variant"]) {
  switch (variant) {
    case "destructive":
      return "bg-danger-600 text-white shadow-sm hover:bg-danger-700 active:bg-danger-800";
    case "outline":
      return "border border-line-strong bg-surface-raised text-fg shadow-xs hover:border-state-primary-border hover:bg-surface-sunken active:bg-surface-muted";
    case "secondary":
      return "border border-line bg-surface-muted text-fg shadow-xs hover:bg-surface-muted active:bg-line-strong";
    case "ghost":
      return "text-fg-muted hover:bg-surface-muted hover:text-fg active:bg-surface-muted";
    case "link":
      return "bg-transparent text-state-primary underline-offset-4 hover:underline";
    case "default":
    default:
      return "bg-primary-700 text-white shadow-sm hover:bg-primary-800 active:bg-primary-900 dark:bg-accent-300 dark:text-[#191307] dark:shadow-[0_1px_0_rgba(255,255,255,0.14),0_10px_24px_-10px_rgba(235,193,85,0.55)] dark:hover:bg-accent-200 dark:hover:text-[#191307] dark:active:bg-accent-400 dark:active:text-[#191307]";
  }
}

function sizeStyles(size: ButtonProps["size"]) {
  switch (size) {
    case "sm":
      return "h-8 px-3 text-xs";
    case "lg":
      return "h-11 px-6 text-base";
    case "icon":
      return "h-10 w-10";
    case "icon-sm":
      return "h-8 w-8";
    case "default":
    default:
      return "h-10 px-4";
  }
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = "default", size = "default", asChild = false, type, children, ...props },
    ref
  ) => {
    const classes = cn(buttonBase(), variantStyles(variant), sizeStyles(size), className);

    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<{ className?: string }>;
      return React.cloneElement(child, {
        className: cn(classes, child.props.className),
      });
    }

    return (
      <button ref={ref} type={type ?? "button"} className={classes} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export { Button };
