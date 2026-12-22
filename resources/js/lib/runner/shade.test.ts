import { describe, expect, test } from 'vite-plus/test';

import { shadowOf } from './shade';

/** A sun in the east, `degrees` above the horizon. */
function sun(degrees: number) {
    const angle = (degrees * Math.PI) / 180;

    return { x: Math.cos(angle), y: Math.sin(angle), z: 0 };
}

describe('shadowOf', () => {
    test('falls away from the sun, as long as the sun is low', () => {
        const [x, z] = shadowOf([10, 4, -5], sun(45));

        expect(x).toBeCloseTo(6);
        expect(z).toBeCloseTo(-5);
        expect(shadowOf([10, 4, -5], sun(30))[0]).toBeLessThan(x);
    });

    test('starts at the foot of what throws it', () => {
        expect(shadowOf([10, 0, -5], sun(20))).toEqual([10, -5]);
    });

    test('stops getting longer when the sun sets', () => {
        expect(shadowOf([0, 10, 0], sun(4))).toEqual(shadowOf([0, 10, 0], sun(-8)));
    });
});
