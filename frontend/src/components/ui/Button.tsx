import * as React from "react";

import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  asChild?: boolean;
}

function buttonBase() {
  return [
    "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:pointer-events-none disabled:opacity-50",
  ].join(" ");
}

function variantStyles(variant: ButtonProps["variant"]) {
  switch (variant) {
    case "destructive":
      return "bg-danger-500 text-primary-50 shadow-sm hover:bg-danger-600";
    case "outline":
      return "border border-slate-200 bg-white shadow-sm hover:bg-slate-100";
    case "secondary":
      return "bg-slate-200 text-slate-900 shadow-sm hover:bg-slate-300";
    case "ghost":
      return "hover:bg-slate-200 hover:text-slate-900";
    case "link":
      return "text-primary-600 underline-offset-4 hover:underline bg-transparent border-none shadow-none";
    case "default":
    default:
      return "bg-primary-900 text-primary-50 shadow-sm hover:bg-primary-800";
  }
}

function sizeStyles(size: ButtonProps["size"]) {
  switch (size) {
    case "sm":
      return "h-9 rounded-md px-3";
    case "lg":
      return "h-11 rounded-md px-8";
    case "icon":
      return "h-10 w-10 rounded-md";
    case "default":
    default:
      return "h-10 px-4 py-2";
  }
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? React.Fragment : "button";
    return (
      <Comp
        className={cn(buttonBase(), variantStyles(variant), sizeStyles(size), className)}
        ref={ref}
        {...(asChild ? {} : { type: props.type ?? "button" })}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button };
