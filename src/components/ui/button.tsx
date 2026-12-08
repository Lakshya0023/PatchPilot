import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-[transform,background-color,border-color,color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1.2,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0908] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none active:scale-[0.97] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "btn-liquid bg-liquid-primary text-stone-900 font-semibold border border-white/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-2px_6px_rgba(120,90,40,0.25),0_8px_26px_-8px_rgba(232,213,176,0.55),0_0_0_1px_rgba(0,0,0,0.35)] hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),inset_0_-2px_6px_rgba(120,90,40,0.2),0_14px_36px_-8px_rgba(246,231,200,0.7),0_0_0_1px_rgba(0,0,0,0.35)]",
        secondary:
          "btn-liquid bg-white/[0.08] text-stone-100 border border-white/[0.12] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_14px_-6px_rgba(0,0,0,0.5)] hover:bg-white/[0.13] hover:border-white/20 hover:-translate-y-0.5",
        outline:
          "bg-white/[0.035] text-stone-200 border border-white/[0.12] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-white/[0.09] hover:text-white hover:border-white/20 hover:-translate-y-0.5",
        ghost:
          "text-stone-300 hover:bg-white/[0.07] hover:text-white",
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
