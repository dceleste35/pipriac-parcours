import { describe, expect, test } from 'vite-plus/test';

import { renderRatio, watchPace } from './resolution';

describe('renderRatio', () => {
    test.each([
        ['full', 2_100_000],
        ['light', 1_000_000],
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

describe('watchPace', () => {
    /** Runs a device for `windows` lots of frames, whose pace depends on the steps already given up. */
    function run(windows: number, paceAt: (step: number) => number) {
        const pace = watchPace();
        let step = 0;

        return Array.from({ length: windows }, () => {
            for (let frame = 0; frame < 16; frame++) {
                step = pace.frame(paceAt(step));
            }

            return step;
        });
    }

    test('leaves a device that keeps up alone', () => {
        expect(run(4, () => 16)).toEqual([0, 0, 0, 0]);
    });

    test('gives up sharpness as long as it buys speed', () => {
        expect(run(4, (step) => [60, 42, 24][step])).toEqual([1, 2, 2, 2]);
    });

    test('takes sharpness back when something else sets the pace', () => {
        expect(run(5, () => 33.3)).toEqual([1, 0, 0, 0, 0]);
    });

    test('does not count time spent away as a slow frame', () => {
        const pace = watchPace();

        for (let frame = 0; frame < 15; frame++) {
            pace.frame(100);
        }

        pace.pause();

        expect(pace.frame(100)).toBe(0);
    });
});
