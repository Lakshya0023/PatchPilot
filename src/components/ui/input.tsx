import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink transition-[border-color,background-color,box-shadow] duration-200 placeholder:text-muted hover:border-line focus-visible:outline-none focus-visible:border-ink focus-visible:bg-hover focus-visible:ring-4 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
