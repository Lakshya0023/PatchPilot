"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TiltCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Maximum rotation in degrees. */
  maxTilt?: number;
  /** Colour of the soft glow shown while hovering. */
  glow?: string;
  /** Render a light glare that follows the pointer. */
  glare?: boolean;
}

/**
 * A surface that tilts in 3D toward the pointer, lifts, and catches a moving
 * glare. Only reacts to a mouse/pen (never touch) and is disabled under
 * `prefers-reduced-motion` via CSS.
 */
export function TiltCard({
  maxTilt = 7,
  glow,
  glare = true,
  className,
  style,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: TiltCardProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const frame = React.useRef(0);

  React.useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    onPointerMove?.(e);
    if (e.pointerType === "touch") return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty("--rx", `${((0.5 - py) * maxTilt).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${((px - 0.5) * maxTilt).toFixed(2)}deg`);
      el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      el.dataset.tilting = "true";
    });
  }

  function handleLeave(e: React.PointerEvent<HTMLDivElement>) {
    onPointerLeave?.(e);
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    delete el.dataset.tilting;
  }

  return (
    <div
      ref={ref}
      className={cn("tilt-card", className)}
      style={
        glow
          ? ({ ...style, "--glow": glow } as React.CSSProperties)
          : style
      }
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...props}
    >
      {children}
      {glare && <span aria-hidden="true" className="tilt-glare" />}
    </div>
  );
}
