import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}

export function BrandLogo({
  className,
  size = "md",
  showTagline = false,
}: BrandLogoProps) {
  const iconSize = size === "sm" ? 34 : size === "lg" ? 46 : 38;

  return (
    <div className={cn("group inline-flex items-center gap-3", className)}>
      <div
        className="relative flex items-center justify-center rounded-[30%] bg-brand-conic p-px transition-transform duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)] group-hover:-rotate-6 group-hover:scale-105"
        style={{ width: iconSize, height: iconSize }}
      >
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[30%] bg-primary">
          {/* top reflection (removed in the monochrome theme) */}
          <span
            aria-hidden="true"
            className="absolute inset-x-1 top-0.5 h-1/2 rounded-[40%] bg-transparent"
          />
          <svg
            width={Math.round(iconSize * 0.58)}
            height={Math.round(iconSize * 0.58)}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="relative"
          >
            <path
              d="M12 2.5L4.5 5.8V11.6C4.5 16.5 7.7 20.9 12 22C16.3 20.9 19.5 16.5 19.5 11.6V5.8L12 2.5Z"
              stroke="var(--pp-on-primary)"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M9.2 12.2L11.2 14.2L15.2 9.8"
              stroke="var(--pp-on-primary)"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
      <div className="flex flex-col">
        <span
          className={cn(
            "font-semibold tracking-tight text-ink",
            size === "sm" && "text-[15px]",
            size === "md" && "text-lg",
            size === "lg" && "text-2xl"
          )}
        >
          Patch<span className="text-gradient-accent">Pilot</span>
        </span>
        {showTagline && (
          <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
            SDLC Security Command
          </span>
        )}
      </div>
    </div>
  );
}
