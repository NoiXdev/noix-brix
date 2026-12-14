import { describe, expect, it } from 'vitest';
import { qrModule, qrPath } from './qrGeometry';

describe('qrModule', () => {
    it('takes whole CSS pixels for a module and splits the rest into the quiet zone', () => {
        expect(qrModule(21, 160)).toEqual({ module: 5, offset: 27 });
    });

    it('admits a 53-module code at 128 with a module of 2', () => {
        expect(qrModule(53, 128)?.module).toBe(2);
    });

    it('refuses a module under 2 pixels', () => {
        expect(qrModule(57, 128)).toBeNull();
    });
});

describe('qrPath', () => {
    it('draws one run per maximal stretch of dark modules in a row', () => {
        const path = qrPath(
            [
                [true, false],
                [false, true],
            ],
            5,
            10,
        );
        expect(path).toBe('M10 10h5v5h-5zM15 15h5v5h-5z');
    });

    it('joins neighbours in a row into one run', () => {
        expect(qrPath([[true, true, false, true]], 2, 0)).toBe('M0 0h4v2h-4zM6 0h2v2h-2z');
    });

    it('draws nothing for a row with no dark module', () => {
        expect(qrPath([[false, false]], 3, 1)).toBe('');
    });
});
