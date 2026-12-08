import { CheckCircle2, Lock, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

interface HeroOrbProps {
  className?: string;
  /** Show the floating glass status chips around the orb. */
  showChips?: boolean;
}

/**
 * A pure-CSS 3D scene: a glossy glass sphere holding the PatchPilot shield,
 * wrapped in orbiting rings, with floating glass status chips.
 */
export function HeroOrb({ className, showChips = true }: HeroOrbProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "orb-scene relative mx-auto aspect-square w-full max-w-[420px]",
        className
      )}
    >
      {/* Soft light pool underneath */}
      <div className="absolute left-1/2 top-[88%] h-10 w-2/3 -translate-x-1/2 rounded-[100%] bg-champagne-600/35 blur-2xl" />

      <div className="absolute inset-[12%] animate-float [perspective:900px] [transform-style:preserve-3d]">
        <div className="orb-ring orb-ring--a" />
        <div className="orb-ring orb-ring--b" />
        <div className="orb-ring orb-ring--c" />

        <div className="orb-core absolute inset-[14%] flex items-center justify-center rounded-full">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-[42%] w-[42%] drop-shadow-[0_0_18px_rgba(246,231,200,0.7)]"
          >
            <defs>
              <linearGradient id="orbShield" x1="4" y1="2" x2="20" y2="22">
                <stop offset="0%" stopColor="#e0f2fe" />
                <stop offset="55%" stopColor="#60a5fa" />
                <stop offset="100%" stopColor="#2dd4bf" />
              </linearGradient>
            </defs>
            <path
              d="M12 2.5L4.5 5.8V11.6C4.5 16.5 7.7 20.9 12 22C16.3 20.9 19.5 16.5 19.5 11.6V5.8L12 2.5Z"
              fill="rgba(255,255,255,0.06)"
              stroke="url(#orbShield)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path
              d="M9.2 12.2L11.2 14.2L15.2 9.8"
              stroke="#6ee7b7"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {showChips && (
        <>
          <div className="glass glass-rim absolute left-0 top-[16%] flex animate-float-slow items-center gap-2 rounded-2xl px-3 py-2 [animation-delay:-2s]">
            <span className="chip-3d flex h-7 w-7 items-center justify-center rounded-xl text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5" />
            </span>
            <div className="leading-tight">
              <p className="text-[10px] text-stone-400">Critical</p>
              <p className="font-mono text-xs font-semibold text-white">
                CVSS 9.8
              </p>
            </div>
          </div>

          <div className="glass glass-rim absolute right-0 top-[38%] flex animate-float items-center gap-2 rounded-2xl px-3 py-2 [animation-delay:-4s]">
            <span className="chip-3d flex h-7 w-7 items-center justify-center rounded-xl text-champagne-300">
              <Lock className="h-3.5 w-3.5" />
            </span>
            <div className="leading-tight">
              <p className="text-[10px] text-stone-400">Isolation</p>
              <p className="text-xs font-semibold text-white">RLS enforced</p>
            </div>
          </div>

          <div className="glass glass-rim absolute bottom-[10%] left-[8%] flex animate-float-slow items-center gap-2 rounded-2xl px-3 py-2 [animation-delay:-7s]">
            <span className="chip-3d flex h-7 w-7 items-center justify-center rounded-xl text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
            <div className="leading-tight">
              <p className="text-[10px] text-stone-400">Remediation</p>
              <p className="text-xs font-semibold text-white">Verified fix</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
