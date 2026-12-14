import { describe, expect, test } from 'vite-plus/test';

import { measure, offset } from './course';
import type { LngLat } from './course';
import { plantTrees } from './woods';
import type { WoodOutline } from './woods';

const CENTRE: LngLat = [-1.9455, 47.8095];

/** A square wood of `side` metres around the centre, with an optional square clearing in its middle. */
function square(side: number, clearing = 0): WoodOutline {
    const ring = (size: number): LngLat[] => {
        const corner = (east: number, north: number) =>
            offset(offset(CENTRE, 90, (east * size) / 2), 0, (north * size) / 2);

        return [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), corner(-1, -1)];
    };

    return clearing > 0 ? [ring(side), ring(clearing)] : [ring(side)];
}

function away(from: LngLat, to: LngLat) {
    return measure([
        [...from, 0],
        [...to, 0],
    ]).total;
}

/** Where each tree stands: the middle of its first storey. */
function trunks(tiers: ReturnType<typeof plantTrees>, storeys: number): LngLat[] {
    return tiers
        .filter((_, index) => index % storeys === 0)
        .map(({ outline }) => [(outline[0][0] + outline[3][0]) / 2, (outline[0][1] + outline[3][1]) / 2]);
}

const PLANTING = { centre: CENTRE, radius: 300, course: [] as LngLat[], clearance: 10 };

describe('plantTrees', () => {
    test('plants a wood and nothing outside it', () => {
        const spots = trunks(plantTrees([{ outline: square(200), conifers: true }], PLANTING), 3);

        expect(spots.length).toBeGreaterThan(80);

        for (const spot of spots) {
            expect(Math.abs(away(CENTRE, [spot[0], CENTRE[1]]))).toBeLessThan(101);
            expect(Math.abs(away(CENTRE, [CENTRE[0], spot[1]]))).toBeLessThan(101);
        }
    });

    test('leaves clearings empty', () => {
        const spots = trunks(plantTrees([{ outline: square(200, 120), conifers: true }], PLANTING), 3);

        expect(spots.length).toBeGreaterThan(30);

        for (const spot of spots) {
            const [east, north] = [away(CENTRE, [spot[0], CENTRE[1]]), away(CENTRE, [CENTRE[0], spot[1]])];

            expect(Math.max(east, north)).toBeGreaterThan(59);
        }
    });

    test('keeps the course clear', () => {
        const course = [offset(CENTRE, 270, 150), offset(CENTRE, 90, 150)];
        const spots = trunks(plantTrees([{ outline: square(200), conifers: false }], { ...PLANTING, course }), 3);

        expect(spots.length).toBeGreaterThan(50);

        for (const spot of spots) {
            expect(away(spot, [spot[0], CENTRE[1]])).toBeGreaterThan(9.5);
        }
    });

    test('plants the same trees wherever the map is looked at from', () => {
        const woods = [{ outline: square(200), conifers: true }];
        const here = trunks(plantTrees(woods, PLANTING), 3);
        const there = trunks(plantTrees(woods, { ...PLANTING, centre: offset(CENTRE, 40, 90) }), 3);
        const key = (spot: LngLat) => `${spot[0].toFixed(6)},${spot[1].toFixed(6)}`;
        const seen = new Set(here.map(key));

        expect(there.filter((spot) => seen.has(key(spot))).length).toBeGreaterThan(here.length * 0.9);
    });

    test('stacks each tree in storeys that rise and narrow', () => {
        const [low, middle, top] = plantTrees([{ outline: square(200), conifers: true }], PLANTING);

        expect(middle.base).toBeLessThan(low.height);
        expect(top.height).toBeGreaterThan(middle.height);
        expect(away(top.outline[0], top.outline[3])).toBeLessThan(away(low.outline[0], low.outline[3]));
    });
});
