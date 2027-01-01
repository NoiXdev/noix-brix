import { describe, expect, it } from 'vitest';
import { safeHref } from './safeHref';

describe('safeHref', () => {
    it('passes http, https and a relative address as a link', () => {
        for (const url of [
            'https://files.example/7',
            'HTTP://files.example/7',
            '/files/7',
            'files/7',
            '?download',
            '#top',
            '//files.example/7',
        ]) {
            expect(safeHref(url)).toBe(url);
        }
    });

    it('refuses any other scheme as a link, however it is spelled', () => {
        for (const url of [
            'javascript:alert(1)',
            ' JavaScript:alert(1)',
            'java\tscript:alert(1)',
            '\u0000javascript:alert(1)',
            'data:text/html,<p>x</p>',
            'data:image/png;base64,AAAA',
            'blob:https://app.example/1',
            'vbscript:x',
            'file:///etc/passwd',
        ]) {
            expect(safeHref(url)).toBeNull();
        }
    });

    it('adds blob: for a download, and blob: and data:image/ for a picture', () => {
        expect(safeHref('blob:https://app.example/1', 'download')).toBe(
            'blob:https://app.example/1',
        );
        expect(safeHref('data:image/png;base64,AAAA', 'download')).toBeNull();
        expect(safeHref('blob:https://app.example/1', 'picture')).toBe(
            'blob:https://app.example/1',
        );
        expect(safeHref('data:image/png;base64,AAAA', 'picture')).toBe(
            'data:image/png;base64,AAAA',
        );
        expect(safeHref('data:text/html,x', 'picture')).toBeNull();
        expect(safeHref('javascript:x', 'picture')).toBeNull();
    });

    it('gives nothing for nothing', () => {
        expect(safeHref(undefined)).toBeNull();
        expect(safeHref(null)).toBeNull();
        expect(safeHref('')).toBeNull();
        expect(safeHref('   ')).toBeNull();
    });

    it('refuses a value that is not a string rather than throwing', () => {
        for (const value of [new URL('https://files.example/7'), 7, {}, [], true]) {
            for (const use of ['link', 'download', 'picture'] as const) {
                expect(safeHref(value as unknown as string, use)).toBeNull();
            }
        }
    });
});
