import { describe, expect, test } from 'vite-plus/test';

import { renderRatio } from './resolution';

describe('renderRatio', () => {
    test.each([
        ['full', 2_100_000],
        ['light', 800_000],
    ] as const)('caps the number of pixels for %s detail', (detail, limit) => {
        for (const [width, height, density] of [
            [3840, 2160, 1],
            [1440, 900, 2],
            [390, 844, 3],
        ]) {
            const ratio = renderRatio(width, height, density, detail, 0);

            expect(Math.floor(width * ratio) * Math.floor(height * ratio)).toBeLessThanOrEqual(limit);
            expect(ratio).toBeLessThanOrEqual(density);
        }
    });

    test('keeps a native display sharp until it struggles, then saves pixels at every step', () => {
        const ratios = [0, 1, 2].map((step) => renderRatio(1280, 720, 1, 'full', step));

        expect(ratios[0]).toBe(1);
        expect(ratios[1]).toBeLessThan(ratios[0]);
        expect(ratios[2]).toBeLessThan(ratios[1]);
    });
});
