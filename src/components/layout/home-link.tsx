"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface HomeLinkProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

/**
 * The PatchPilot logo link. Always goes to the homepage; when the user is
 * already there it scrolls smoothly back to the top instead.
 */
export function HomeLink({ children, className, onClick }: HomeLinkProps) {
  const pathname = usePathname();

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.();
    if (pathname !== "/") return;
    // let modified clicks (open in new tab / window) behave normally
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    if (window.location.hash) {
      window.history.replaceState(window.history.state, "", "/");
    }
  };

  return (
    <Link
      href="/"
      aria-label="PatchPilot home"
      onClick={handleClick}
      className={cn(
        "inline-flex items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className
      )}
    >
      {children}
    </Link>
  );
}
