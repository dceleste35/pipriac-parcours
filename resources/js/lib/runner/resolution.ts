/** Limit the whole frame as well as pixel density, including on 4K displays at native scale. */
export function renderRatio(width: number, height: number, density: number, detail: 'full' | 'light', step: number) {
    const budget = detail === 'full' ? 2_100_000 : 800_000;
    const sharpness = detail === 'full' ? 2 : 1.4;
    const ratio = Math.min(density, sharpness, Math.sqrt(budget / (width * height)));

    // Apply each reduction to the actual resolution, even when pixel density is already 1.
    return ratio * 0.8 ** step;
}
