import { describe, expect, it } from 'vitest';
import { menuHref } from './menuHref';

describe('menuHref', () => {
    // Fails if: a link row the application wrote (a mail, a call, a file not yet stored) is drawn
    // dead.
    it.each([
        'https://example.com/parts/7',
        'http://example.com',
        'mailto:workshop@example.com',
        'tel:+4930123456',
        'blob:https://example.com/0b7c2f',
        '/jobs/42',
        'jobs/42',
        '?page=2',
        '#notes',
        '//example.com/x',
    ])('draws %s as given', (url) => {
        expect(menuHref(url)).toBe(url);
    });

    it.each([
        'javascript:alert(1)',
        'JavaScript:alert(1)',
        '  javascript:alert(1)',
        '\u0001\u0010javascript:alert(1)',
        'java\tscript:alert(1)',
        'java\nscript:alert(1)',
        'jav\r\nascript:alert(1)',
        'vbscript:msgbox(1)',
        'VBScript:msgbox(1)',
        'data:text/html,<p>x</p>',
        ' DATA:text/html;base64,PHA+eDwvcD4=',
    ])('refuses %j, whose scheme can run script', (url) => {
        expect(menuHref(url)).toBeNull();
    });

    it('refuses no address, an empty one and one of spaces alone', () => {
        expect(menuHref(undefined)).toBeNull();
        expect(menuHref(null)).toBeNull();
        expect(menuHref('')).toBeNull();
        expect(menuHref('   ')).toBeNull();
        expect(menuHref(42 as unknown as string)).toBeNull();
    });
});
