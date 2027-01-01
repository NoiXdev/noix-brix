import { describe, expect, it } from 'vitest';
import type { UploadHeld, UploadLimits } from './uploadLimit';
import { FILE_UPLOAD_LABELS } from '../labels/file-upload';
import {
    fileTooLarge,
    formatBytes,
    formatMegabytes,
    formatOverLimit,
    MAX_UPLOAD_BYTES,
    uploadRefusal,
} from './uploadLimit';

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

    it.each([
        [84_000, 'de', '84 kB'],
        [1_200_000, 'de', '1,2 MB'],
        [2_000_000, 'de', '2 MB'],
        [3_400_000_000, 'fr', '3,4 GB'],
        [1_200_000, 'pl-PL', '1,2 MB'],
        [1_234_500_000_000_000, 'de', '1234,5 TB'],
        [-1, 'de', '0 B'],
        [-0, 'de', '0 B'],
    ])('reads %d in %s as %s', (bytes, locale, text) => {
        expect(formatBytes(bytes, locale)).toBe(text);
    });

    it('writes English as it writes no language', () => {
        for (const bytes of [
            0, 512, 999.6, 1000, 999_499, 999_500, 1_250_000, 999_950_000, 5e15, -1,
        ]) {
            expect(formatBytes(bytes, 'en')).toBe(formatBytes(bytes));
        }
    });

    it.each(['', 'de_DE', 'not a language'])('keeps the plain form for the tag "%s"', (tag) => {
        expect(formatBytes(1_200_000, tag)).toBe('1.2 MB');
    });
});

describe('formatOverLimit', () => {
    it.each([
        [120_000_000, 100 * MB, undefined, '120 MB', '104.9 MB'],
        // Each rounds to the limit's own text, and is written one step above it.
        [100 * MB + 1, 100 * MB, undefined, '105 MB', '104.9 MB'],
        [1_000_001, 1_000_000, 'de', '1,1 MB', '1 MB'],
        [84_001, 84_000, undefined, '85 kB', '84 kB'],
        [999_001, 999_000, undefined, '1 MB', '999 kB'],
        [999_900_001, 999_900_000, undefined, '1 GB', '999.9 MB'],
        [500, 1000, undefined, '500 B', '1 kB'],
        [1000, 1000, undefined, '1 kB', '1 kB'],
    ])('writes %d over %d in %s as %s and %s', (bytes, limit, locale, size, max) => {
        expect(formatOverLimit(bytes, limit, locale)).toEqual({ size, max });
    });
});

describe('uploadRefusal', () => {
    const refusal = (bytes: number, held: UploadHeld, limits: UploadLimits, locale?: string) =>
        uploadRefusal(fileOfSize(bytes), held, limits, FILE_UPLOAD_LABELS, locale);

    it('takes everything without a limit, and a file that meets each limit exactly', () => {
        expect(refusal(5 * MB, { count: 40, bytes: 900 * MB }, {})).toBeNull();
        const limits = { maxBytes: 10, maxFiles: 3, maxTotalBytes: 30 };
        expect(refusal(10, { count: 2, bytes: 20 }, limits)).toBeNull();
    });

    it('names the first limit a file breaks: its size, the count, the total', () => {
        const limits = { maxBytes: 2_000_000, maxFiles: 2, maxTotalBytes: 3_000_000 };
        const full = { count: 2, bytes: 2_900_000 };
        expect(refusal(2_500_000, full, limits)).toBe(
            '“report.pdf” is too large (2.5 MB) – the maximum is 2 MB.',
        );
        expect(refusal(200_000, full, limits)).toBe(
            '“report.pdf” was not added – maximum number of files: 2.',
        );
        expect(refusal(200_000, { count: 1, bytes: 2_900_000 }, limits, 'de')).toBe(
            '“report.pdf” was not added – all files together would be 3,1 MB, the maximum is 3 MB.',
        );
    });
});
