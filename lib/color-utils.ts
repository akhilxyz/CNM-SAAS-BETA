/**
 * Server-side hex → oklch conversion for SSR color injection.
 * Prevents flash of default primary color before client JS hydrates.
 */
export function hexToOklchServer(hex: string): string {
    const h = hex.replace('#', '');
    if (h.length !== 6) return `oklch(0.69 0.17 145)`; // fallback

    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;

    const toLinear = (c: number) =>
        c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

    const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);

    const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
    const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
    const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

    const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);

    const L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_;
    const a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
    const bC = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;

    const C = Math.sqrt(a * a + bC * bC);
    let H = Math.atan2(bC, a) * (180 / Math.PI);
    if (H < 0) H += 360;

    return `oklch(${L.toFixed(4)} ${C.toFixed(4)} ${H.toFixed(2)})`;
}

export function buildPrimaryColorStyle(primaryColor: string | null | undefined): string {
    // If no color is saved, don't override — let globals.css default colors take effect
    if (!primaryColor) return '';

    const oklch = hexToOklchServer(primaryColor);

    return `
    :root {
      --primary: ${oklch};
      --ring: ${oklch};
      --sidebar-primary: ${oklch};
      --sidebar-ring: ${oklch};
    }
    .dark {
      --primary: ${oklch};
      --ring: ${oklch};
      --sidebar-primary: ${oklch};
      --sidebar-ring: ${oklch};
    }
  `;
}
