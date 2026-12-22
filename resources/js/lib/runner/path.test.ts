import { describe, expect, test } from 'vite-plus/test';

import type { OutlinePoint } from '../../types';
import { beside, forwardAt, pathFinder, pathFromOutline, pointAt, proceduralPath } from './path';
import type { RunnerPath, Vec3 } from './path';

/** A five-kilometre course with hairpins every 150 m and a hill in the middle. */
function zigzag(): OutlinePoint[] {
    return Array.from({ length: 64 }, (_, index): OutlinePoint => {
        const leg = Math.floor(index / 2);

        return [index % 2 === 0 ? 0 : 150, leg * 80, 40 * Math.sin((index / 63) * Math.PI)];
    });
}

/** A square loop of four kilometres that comes back to its start. */
function square(): OutlinePoint[] {
    const corners: [number, number][] = [
        [0, 0],
        [1000, 0],
        [1000, 1000],
        [0, 1000],
        [0, 0],
    ];

    return Array.from({ length: 65 }, (_, index): OutlinePoint => {
        const side = Math.min(Math.floor(index / 16), 3);
        const along = (index - side * 16) / 16;
        const [from, to] = [corners[side], corners[side + 1]];

        return [from[0] + (to[0] - from[0]) * along, from[1] + (to[1] - from[1]) * along, 0];
    });
}

function ground(from: Vec3, to: Vec3) {
    return Math.hypot(to[0] - from[0], to[2] - from[2]);
}

/** The radius of the circle through three points 6 m apart around `distance`. */
function radiusAt(path: RunnerPath, distance: number) {
    const [a, b, c] = [pointAt(path, distance - 6), pointAt(path, distance), pointAt(path, distance + 6)];
    const area = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2;

    return area < 1e-9 ? Infinity : (ground(a, b) * ground(b, c) * ground(a, c)) / (4 * area);
}

describe.each([
    ['a course with hairpins', () => pathFromOutline(zigzag())],
    ['a loop', () => pathFromOutline(square())],
    ['the procedural path', proceduralPath],
])('%s', (_, build) => {
    const path = build();

    test('runs about 440 m between its two lines, with room before and after', () => {
        expect(path.finish - path.start).toBeGreaterThan(420);
        expect(path.finish - path.start).toBeLessThan(460);
        expect(path.start).toBeGreaterThanOrEqual(30);
        expect(path.points.length - 1 - path.finish).toBeGreaterThanOrEqual(40);
    });

    test('has its points one metre apart', () => {
        for (let index = 1; index < path.points.length; index++) {
            const step = ground(path.points[index - 1], path.points[index]);

            expect(step).toBeGreaterThan(0.9);
            expect(step).toBeLessThan(1.1);
        }
    });

    test('has no bend too tight for an eye-level camera', () => {
        for (let distance = 6; distance < path.points.length - 7; distance += 3) {
            expect(radiusAt(path, distance)).toBeGreaterThan(12);
        }
    });

    test('never climbs steeper than a runner would', () => {
        for (let distance = 0; distance < path.points.length - 6; distance += 5) {
            const rise = pointAt(path, distance + 5)[1] - pointAt(path, distance)[1];

            expect(Math.abs(rise) / 5).toBeLessThan(0.14);
        }
    });
});

describe('pathFromOutline', () => {
    test('keeps the climbs of the course, lowest point on the ground', () => {
        const path = pathFromOutline(zigzag());
        const heights = path.points.map((point) => point[1]);

        expect(Math.min(...heights)).toBeCloseTo(0, 1);
        expect(Math.max(...heights)).toBeGreaterThan(3);
        // The hill is in the middle of the course, not at its ends.
        expect(pointAt(path, (path.start + path.finish) / 2)[1]).toBeGreaterThan(pointAt(path, path.start)[1] + 3);
    });

    test('treats a course that comes back to its start as a loop with one line', () => {
        const path = pathFromOutline(square());

        expect(path.loop).toBe(true);
        expect(ground(pointAt(path, path.start), pointAt(path, path.finish))).toBeLessThan(1.5);

        const [start, finish] = [forwardAt(path, path.start), forwardAt(path, path.finish)];

        expect(start[0] * finish[0] + start[1] * finish[1]).toBeGreaterThan(0.95);
    });

    test('keeps two lines when the course ends elsewhere', () => {
        const path = pathFromOutline(zigzag());

        expect(path.loop).toBe(false);
        expect(ground(pointAt(path, path.start), pointAt(path, path.finish))).toBeGreaterThan(20);
    });
});

describe('proceduralPath', () => {
    test('is the same path on every visit', () => {
        expect(proceduralPath()).toEqual(proceduralPath());
    });
});

describe('around the path', () => {
    const path = proceduralPath();

    test('beside() steps off to the right of the direction of travel', () => {
        const [x, , z] = pointAt(path, 100);
        const [forwardX, forwardZ] = forwardAt(path, 100);
        const [rightX, , rightZ] = beside(path, 100, 4);

        expect(ground([x, 0, z], [rightX, 0, rightZ])).toBeCloseTo(4);
        // Facing north (-z), the right-hand side is east (+x): the cross product points up.
        expect(forwardZ * (rightX - x) - forwardX * (rightZ - z)).toBeLessThan(0);
    });

    test('pathFinder() measures the gap to the path, near and far', () => {
        const find = pathFinder(path);
        const [nearX, , nearZ] = beside(path, 200, 10);
        const [farX, , farZ] = beside(path, path.points.length - 1, 0);
        const [aheadX, aheadZ] = forwardAt(path, path.points.length - 1);

        expect(find(nearX, nearZ).gap).toBeGreaterThan(8);
        expect(find(nearX, nearZ).gap).toBeLessThanOrEqual(10.01);
        // Far away the answer is approximate: within the six metres between the points it looks at.
        expect(Math.abs(find(farX + aheadX * 300, farZ + aheadZ * 300).gap - 300)).toBeLessThan(6);
    });

    test('pathFinder() finds the nearest point on either side of a winding path', () => {
        const winding = pathFromOutline(zigzag());
        const find = pathFinder(winding);

        for (let distance = 0; distance < winding.points.length; distance += 11) {
            const probe = beside(winding, distance, distance % 2 === 0 ? 12 : -12);
            const nearest = winding.points.reduce((best, point) =>
                ground(probe, point) < ground(probe, best) ? point : best,
            );
            const side = find(probe[0], probe[2]);

            expect(side.gap).toBeCloseTo(ground(probe, nearest));
            expect(winding.points[side.distance]).toBe(nearest);
        }
    });

    test('pathFinder() keeps the ground level with the path, so it never shows through', () => {
        const winding = pathFromOutline(zigzag());
        const find = pathFinder(winding);

        for (let distance = 4; distance < winding.points.length - 4; distance += 3) {
            for (const lateral of [-2.4, 0, 2.4]) {
                const [x, height, z] = beside(winding, distance, lateral);

                expect(Math.abs(find(x, z).height - height)).toBeLessThan(0.04);
            }
        }
    });

    test('pathFinder() slopes from one stretch of path to the next, without a cliff between them', () => {
        const [low, high] = [0, 20].map((x): Vec3[] =>
            Array.from({ length: 60 }, (_, index): Vec3 => [x, x === 0 ? 0 : 6, -index]),
        );
        const find = pathFinder({ points: [...low, ...high], start: 0, finish: 119, loop: false });
        const heights = Array.from({ length: 21 }, (_, x) => find(x, -30).height);

        expect(heights[0]).toBeCloseTo(0, 1);
        expect(heights[10]).toBeCloseTo(3, 1);
        expect(heights[20]).toBeCloseTo(6, 1);

        for (let x = 1; x < heights.length; x++) {
            expect(heights[x] - heights[x - 1]).toBeLessThan(1);
        }
    });
});
