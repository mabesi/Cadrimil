import { describe, expect, it } from 'vitest';
import { DateHelpers } from '../dateHelpers';

describe('DateHelpers', () => {
    it('serializes dates as local yyyy-MM-dd without UTC shifts', () => {
        expect(DateHelpers.toISOString(new Date(2026, 0, 5))).toBe('2026-01-05');
        expect(DateHelpers.toISOString(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    });

    it('parses yyyy-MM-dd as a local calendar date', () => {
        const parsed = DateHelpers.fromISOString('2026-01-05');

        expect(parsed.getFullYear()).toBe(2026);
        expect(parsed.getMonth()).toBe(0);
        expect(parsed.getDate()).toBe(5);
    });

    it('round-trips the exported date format', () => {
        expect(DateHelpers.toISOString(DateHelpers.fromISOString('2024-02-29'))).toBe('2024-02-29');
    });

    it('counts calendar days between dates', () => {
        expect(DateHelpers.differenceInDays(new Date(2026, 0, 3), new Date(2026, 0, 1))).toBe(2);
        expect(DateHelpers.differenceInDays(new Date(2024, 2, 1), new Date(2024, 1, 28))).toBe(2);
    });

    it('formats dates in the Brazilian pattern', () => {
        expect(DateHelpers.format(new Date(2026, 0, 5), 'dd/MM/yyyy')).toBe('05/01/2026');
    });
});
