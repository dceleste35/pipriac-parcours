import { describe, expect, test } from 'vite-plus/test';

import { readableOn } from './colors';

describe('readableOn', () => {
    test("keeps white on the races' colours, the 10 km orange included", () => {
        for (const color of ['#0236c9', '#610891', '#fd6204', '#034f1f', '#9c0e0e']) {
            expect(readableOn(color)).toBe('#ffffff');
        }
    });

    test('takes ink on light colours', () => {
        for (const color of ['#f8d715', '#f6f3ee', '#ffffff', '#9ad0ff']) {
            expect(readableOn(color)).toBe('#0d0d0f');
        }
    });
});
