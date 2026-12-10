import { describe, expect, it } from 'vitest';
import { fileTooLarge, formatBytes, formatMegabytes, MAX_UPLOAD_BYTES } from './uploadLimit';

const MB = 1024 * 1024;

function fileOfSize(bytes: number, name = 'report.pdf'): File {
    const file = new File(['x'], name, { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: bytes });
    return file;
}

describe('uploadLimit', () => {
    it('caps uploads at 100 MB', () => {
        expect(MAX_UPLOAD_BYTES).toBe(100 * MB);
    });

    it('rounds megabytes up, so a file over the limit never reads as the limit', () => {
        expect(formatMegabytes(230 * MB)).toBe('230 MB');
        expect(formatMegabytes(100 * MB)).toBe('100 MB');
        expect(formatMegabytes(100 * MB + 1)).toBe('101 MB');
    });

    it('lets a file exactly at the limit through', () => {
        expect(fileTooLarge(fileOfSize(100 * MB), '{name}')).toBeNull();
    });

    it('rejects a file one byte over the limit', () => {
        expect(fileTooLarge(fileOfSize(100 * MB + 1), '{size}')).toBe('101 MB');
    });

    it('words a file over the limit with its name, its size and the limit', () => {
        expect(
            fileTooLarge(fileOfSize(230 * MB), '"{name}" is too large ({size}) - max. {max}.'),
        ).toBe('"report.pdf" is too large (230 MB) - max. 100 MB.');
    });

    it('takes a smaller limit when one is given', () => {
        expect(fileTooLarge(fileOfSize(3 * MB), '{size} > {max}', 2 * MB)).toBe('3 MB > 2 MB');
    });
});

describe('formatBytes', () => {
    it.each([
        [0, '0 B'],
        [512, '512 B'],
        [999, '999 B'],
        [1000, '1 kB'],
        [84_000, '84 kB'],
        [999_499, '999 kB'],
        [999_500, '1 MB'],
        [1_200_000, '1.2 MB'],
        [2_000_000, '2 MB'],
        [3_400_000_000, '3.4 GB'],
        [-1, '0 B'],
        [Number.NaN, '0 B'],
    ])('reads %d as %s', (bytes, text) => {
        expect(formatBytes(bytes)).toBe(text);
    });
});
