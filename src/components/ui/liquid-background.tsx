/**
 * Fixed, decorative obsidian canvas rendered once behind every page.
 * Pure CSS (no JS): a beam of light from above, warm haze, drifting stars,
 * a fading grid and film grain.
 */
export function LiquidBackground() {
  return (
    <div aria-hidden="true" className="liquid-canvas">
      <div className="liquid-blob liquid-blob--warm" />
      <div className="liquid-blob liquid-blob--haze" />
      <div className="liquid-blob liquid-blob--ember" />
      <div className="liquid-beam" />
      <div className="liquid-stars liquid-stars--far" />
      <div className="liquid-stars" />
      <div className="liquid-grid" />
      <div className="liquid-noise" />
    </div>
  );
}
