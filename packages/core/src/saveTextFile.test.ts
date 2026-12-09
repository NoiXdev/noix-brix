import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveTextFile } from './saveTextFile';

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('saveTextFile', () => {
    it('clicks a temporary anchor with a blob URL and the file name', () => {
        const created = vi.fn(() => 'blob:log-1');
        vi.stubGlobal(
            'URL',
            Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() }),
        );
        const clicked: HTMLAnchorElement[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
            this: HTMLAnchorElement,
        ) {
            clicked.push(this);
        });
        expect(saveTextFile('stock-count.txt', 'Read 412 rows')).toBe(true);
        expect(created).toHaveBeenCalledWith(expect.any(Blob));
        expect(clicked).toHaveLength(1);
        expect(clicked[0]!.href).toBe('blob:log-1');
        expect(clicked[0]!.download).toBe('stock-count.txt');
        expect(document.body.contains(clicked[0]!)).toBe(false);
    });

    it('revokes the object URL only after a real delay', () => {
        vi.useFakeTimers();
        try {
            const revoked = vi.fn();
            vi.stubGlobal(
                'URL',
                Object.assign(URL, {
                    createObjectURL: () => 'blob:log-2',
                    revokeObjectURL: revoked,
                }),
            );
            vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
            saveTextFile('log.txt', 'x');
            vi.advanceTimersByTime(1000);
            expect(revoked).not.toHaveBeenCalled();
            vi.advanceTimersByTime(40_000);
            expect(revoked).toHaveBeenCalledWith('blob:log-2');
        } finally {
            vi.useRealTimers();
        }
    });

    it('answers false with no document', () => {
        vi.stubGlobal('document', undefined);
        expect(saveTextFile('log.txt', 'x')).toBe(false);
    });
});
