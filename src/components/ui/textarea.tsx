import * as React from "react";
import { cn } from "@/lib/utils";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[96px] w-full rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink transition-[border-color,background-color,box-shadow] duration-200 placeholder:text-muted hover:border-line focus-visible:outline-none focus-visible:border-ink focus-visible:bg-hover focus-visible:ring-4 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
