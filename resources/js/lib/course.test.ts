import { describe, expect, test } from 'vite-plus/test';

import { bearingBetween, gate, measure, offset } from './course';
import type { LngLat } from './course';

const PIPRIAC: LngLat = [-1.9455, 47.8095];

function metres(from: LngLat, to: LngLat) {
    return measure([
        [...from, 0],
        [...to, 0],
    ]).total;
}

describe('offset', () => {
    test('goes the distance asked, in the direction asked', () => {
        for (const bearing of [0, 90, 200, 315]) {
            const there = offset(PIPRIAC, bearing, 250);

            expect(metres(PIPRIAC, there)).toBeCloseTo(250, 0);
            expect(bearingBetween(PIPRIAC, there)).toBeCloseTo(bearing, 0);
        }
    });
});

describe('gate', () => {
    const blocks = gate(PIPRIAC, 40);

    test('stands two pillars either side of the course, with a beam across them', () => {
        const [left, right, beam] = blocks;
        const centre = (outline: LngLat[]): LngLat => [
            (outline[0][0] + outline[2][0]) / 2,
            (outline[0][1] + outline[2][1]) / 2,
        ];

        expect(metres(centre(left.outline), centre(right.outline))).toBeCloseTo(16, 0);
        expect(metres(centre(beam.outline), PIPRIAC)).toBeLessThan(0.5);
        // Across the course: at right angles to the way the runners go.
        expect(
            Math.abs(((bearingBetween(centre(left.outline), centre(right.outline)) - 40 + 360) % 180) - 90),
        ).toBeLessThan(1);
    });

    test('lifts the beam off the ground and tops it level with the pillars', () => {
        const [left, right, beam] = blocks;

        expect(left.base).toBe(0);
        expect(beam.base).toBeGreaterThan(5);
        expect(beam.height).toBe(left.height);
        expect(right.height).toBe(left.height);
    });

    test('closes every outline', () => {
        for (const block of blocks) {
            expect(block.outline[0]).toEqual(block.outline[block.outline.length - 1]);
        }
    });
});
