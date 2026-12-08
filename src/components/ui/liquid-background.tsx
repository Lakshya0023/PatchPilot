/**
 * Fixed, decorative aurora canvas rendered once behind every page.
 * Pure CSS (no JS) — drifting light blobs, a fading grid and film grain.
 */
export function LiquidBackground() {
  return (
    <div aria-hidden="true" className="liquid-canvas">
      <div className="liquid-blob liquid-blob--azure" />
      <div className="liquid-blob liquid-blob--aqua" />
      <div className="liquid-blob liquid-blob--sky" />
      <div className="liquid-blob liquid-blob--dawn" />
      <div className="liquid-grid" />
      <div className="liquid-noise" />
    </div>
  );
}
