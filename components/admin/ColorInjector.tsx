'use client';

import { useEffect } from 'react';

/**
 * Converts a hex color (#rrggbb) to an oklch() string that can be used as a CSS variable.
 * Uses a simplified approximation formula.
 */
function hexToOklch(hex: string): string {
    // Strip #
    const h = hex.replace('#', '');
    if (h.length !== 6) return hex;

    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;

    // sRGB to linear
    const toLinear = (c: number) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);

    // Linear RGB to OKLab (simplified matrix)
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

/**
 * Computes oklab lightness value to determine if foreground should be light or dark.
 */
function getPrimaryForeground(L: number): string {
    // If the primary is light (L > 0.6), use dark foreground; else use white
    return L > 0.6
        ? 'oklch(0.141 0.005 285.823)'   // dark
        : 'oklch(0.986 0.031 120.757)';  // white
}

export function ColorInjector({
    primaryColor,
    secondaryColor,
}: {
    primaryColor?: string | null;
    secondaryColor?: string | null;
}) {
    useEffect(() => {
        const root = document.documentElement;

        // ── Primary color ──
        if (primaryColor) {
            const oklch = hexToOklch(primaryColor);
            const lMatch = oklch.match(/oklch\(([\d.]+)/);
            const L = lMatch ? parseFloat(lMatch[1]) : 0.5;
            const fg = getPrimaryForeground(L);

            root.style.setProperty('--primary', oklch);
            root.style.setProperty('--primary-foreground', fg);
            root.style.setProperty('--ring', oklch);
            root.style.setProperty('--sidebar-primary', oklch);
            root.style.setProperty('--sidebar-primary-foreground', fg);
            root.style.setProperty('--sidebar-ring', oklch);
            // Raw hex for use in inline gradient styles
            root.style.setProperty('--brand-primary', primaryColor);
        }

        // ── Secondary color ──
        if (secondaryColor) {
            root.style.setProperty('--brand-secondary', secondaryColor);
        }
    }, [primaryColor, secondaryColor]);

    return null;
}
