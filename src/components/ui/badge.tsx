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
          "bg-sky-500/15 text-sky-300 border border-sky-500/30",
        variant === "secondary" &&
          "bg-white/[0.07] text-slate-300 border border-white/10",
        variant === "outline" &&
          "border border-white/15 text-slate-300 bg-transparent",
        className
      )}
      {...props}
    />
  );
}
