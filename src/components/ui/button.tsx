import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-[transform,background-color,border-color,color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1.2,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050913] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none active:scale-[0.97] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "btn-liquid bg-liquid-primary text-white font-semibold border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-2px_6px_rgba(0,0,0,0.2),0_8px_24px_-6px_rgba(37,99,235,0.7),0_0_0_1px_rgba(0,0,0,0.2)] hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.55),inset_0_-2px_6px_rgba(0,0,0,0.15),0_14px_34px_-8px_rgba(56,130,246,0.85),0_0_0_1px_rgba(0,0,0,0.2)]",
        secondary:
          "btn-liquid bg-white/[0.08] text-slate-100 border border-white/[0.12] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_14px_-6px_rgba(0,0,0,0.5)] hover:bg-white/[0.13] hover:border-white/20 hover:-translate-y-0.5",
        outline:
          "bg-white/[0.035] text-slate-200 border border-white/[0.12] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-white/[0.09] hover:text-white hover:border-white/20 hover:-translate-y-0.5",
        ghost:
          "text-slate-300 hover:bg-white/[0.07] hover:text-white",
        destructive:
          "btn-liquid bg-rose-500/15 text-rose-200 border border-rose-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_18px_-8px_rgba(244,63,94,0.6)] hover:bg-rose-500/25 hover:text-rose-100 hover:-translate-y-0.5",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-12 px-7 text-[15px]",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
