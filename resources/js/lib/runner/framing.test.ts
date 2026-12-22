import { describe, expect, test } from 'vite-plus/test';

import { framing } from './framing';

describe('framing', () => {
    const crown = 0.312;

    test.each([
        ['a phone', 390, 772],
        ['a phone on its side', 844, 318],
        ['a tablet', 820, 1108],
        ['half a computer screen', 834, 687],
        ['a low window', 1000, 628],
    ])('keeps the top of the start arch in view on %s', (_, width, height) => {
        const { fov, up } = framing(width, height, 'below', crown);
        const top = 0.5 - up - crown / (2 * Math.tan((fov * Math.PI) / 360));

        expect(top).toBeGreaterThan(0.05);
        expect(up).toBeGreaterThan(0.15);
    });

    test('moves the arch away from a title that stands on the left', () => {
        expect(framing(1440, 828, 'side', crown).right).toBeGreaterThan(0);
        expect(framing(1000, 628, 'below', crown).aside).toBeGreaterThan(0);
        expect(framing(390, 772, 'below', crown).aside).toBe(0);
    });
});
