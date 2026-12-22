import { describe, expect, test } from 'vite-plus/test';

import { noiseTile } from './textures';

describe('noiseTile', () => {
    test('repeats without a seam', () => {
        const size = 64;
        const data = noiseTile(size).image.data as Uint8Array;
        const at = (x: number, y: number) => data[((y % size) * size + (x % size)) * 2];
        const steps = (x: number) =>
            Array.from({ length: size }, (_, y) => Math.abs(at(x + 1, y) - at(x, y))).reduce((sum, step) => sum + step);
        const inside = Array.from({ length: size - 1 }, (_, x) => steps(x));

        // Crossing from the last column back to the first is no rougher than any other step.
        expect(steps(size - 1)).toBeLessThanOrEqual(Math.max(...inside));
    });
});
