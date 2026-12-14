import { describe, expect, test } from 'vite-plus/test';

import { CREEP, presenceAt, progressAt } from './timeline';

const HOLDS = [
    { start: 0, end: 100 },
    { start: 900, end: 1300 },
    { start: 2100, end: 2500 },
];

describe('progressAt', () => {
    test('waits at the first stop until the page scrolls', () => {
        expect(progressAt(-50, HOLDS)).toBe(0);
        expect(progressAt(0, HOLDS)).toBe(0);
    });

    test('creeps forward while a stage holds', () => {
        expect(progressAt(900, HOLDS)).toBe(1);
        expect(progressAt(1100, HOLDS)).toBeCloseTo(1 + CREEP / 2);
        expect(progressAt(1300, HOLDS)).toBeCloseTo(1 + CREEP);
    });

    test('eases from one stop to the next', () => {
        const [leaving, halfway, arriving] = [150, 500, 850].map((scroll) => progressAt(scroll, HOLDS));

        expect(halfway).toBeCloseTo((CREEP + 1) / 2);
        // Slow out of the stop and slow into the next one: the ends cover less ground than the middle.
        expect(leaving - CREEP).toBeLessThan((halfway - CREEP) / 4);
        expect(1 - arriving).toBeLessThan((1 - halfway) / 4);
    });

    test('never runs backwards as the page scrolls down', () => {
        let previous = -Infinity;

        for (let scroll = -100; scroll <= 2700; scroll += 20) {
            const progress = progressAt(scroll, HOLDS);

            expect(progress).toBeGreaterThanOrEqual(previous);
            previous = progress;
        }
    });

    test('stays at the last stop once the section is behind', () => {
        expect(progressAt(9000, HOLDS)).toBeCloseTo(2 + CREEP);
    });
});

describe('presenceAt', () => {
    const [hold, viewport] = [HOLDS[1], 800];

    test('a panel is fully there through its hold', () => {
        expect(presenceAt(900, hold, viewport)).toBe(1);
        expect(presenceAt(1300, hold, viewport)).toBe(1);
    });

    test('it is still whole just outside, then fades on both sides', () => {
        expect(presenceAt(900 - 80, hold, viewport)).toBe(1);
        expect(presenceAt(900 - 250, hold, viewport)).toBeGreaterThan(0);
        expect(presenceAt(900 - 250, hold, viewport)).toBeLessThan(1);
        expect(presenceAt(1300 + 250, hold, viewport)).toBeCloseTo(presenceAt(900 - 250, hold, viewport));
    });

    test('it is gone half a viewport away, so two panels never show at once', () => {
        expect(presenceAt(900 - 400, hold, viewport)).toBe(0);
        expect(presenceAt(1300 + 400, hold, viewport)).toBe(0);
    });
});
