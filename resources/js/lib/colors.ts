/** Ink or white, whichever reads better on the given `#rrggbb` background. */
export function readableOn(background: string) {
    const [red, green, blue] = [1, 3, 5].map((start) => channel(parseInt(background.slice(start, start + 2), 16)));
    const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;

    // Saturated colours up to an orange keep white, as the races' own material does; only light ones take ink.
    return luminance > 0.35 ? '#0d0d0f' : '#ffffff';
}

function channel(value: number) {
    const share = value / 255;

    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
}
