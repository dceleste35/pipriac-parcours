import { describe, expect, test } from 'vite-plus/test';

import { formatEventDates } from './dates';

describe('formatEventDates', () => {
    test('two days in a row read as one and the other', () => {
        expect(formatEventDates('2027-04-03', '2027-04-04')).toBe('3 et 4 avril 2027');
    });

    test('a longer edition reads as a span', () => {
        expect(formatEventDates('2027-04-02', '2027-04-04')).toBe('du 2 au 4 avril 2027');
    });

    test('an edition across two months names both, with the first of the month as "1er"', () => {
        expect(formatEventDates('2027-04-30', '2027-05-01')).toBe('du 30 avril au 1er mai 2027');
    });

    test('a one-day edition reads as its day', () => {
        expect(formatEventDates('2027-04-03', '2027-04-03')).toBe('samedi 3 avril 2027');
    });
});
