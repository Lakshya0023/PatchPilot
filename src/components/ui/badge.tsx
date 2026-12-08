import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "outline" | "secondary";
}

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide backdrop-blur-md transition-colors",
        variant === "default" &&
          "bg-hover text-ink border border-ink",
        variant === "secondary" &&
          "bg-hover text-ink border border-line",
        variant === "outline" &&
          "border border-line text-ink bg-transparent",
        className
      )}
      {...props}
    />
  );
}
