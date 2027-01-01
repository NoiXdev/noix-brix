import { describe, expect, it } from 'vitest';
import { logDisplayText, parseAnsi, stripAnsi } from './ansi';

const esc = (codes: string) => `\u001b[${codes}m`;

describe('parseAnsi', () => {
    it('reads a colour and a reset into segments', () => {
        expect(parseAnsi(`${esc('31')}fail${esc('0')} ok`)).toEqual([
            { text: 'fail', role: '--syntax-invalid' },
            { text: ' ok' },
        ]);
    });

    it('maps the bright colours like the normal ones, and grey to the comment role', () => {
        expect(parseAnsi(`${esc('92')}a${esc('32')}b`)).toEqual([
            { text: 'ab', role: '--syntax-string' },
        ]);
        const roles = ['31', '32', '33', '34', '35', '36', '90'].map(
            (code) => parseAnsi(`${esc(code)}x`)[0]!.role,
        );
        expect(roles).toEqual([
            '--syntax-invalid',
            '--syntax-string',
            '--syntax-attribute',
            '--syntax-tag',
            '--syntax-keyword',
            '--syntax-meta',
            '--syntax-comment',
        ]);
        for (const code of ['30', '37', '97', '39']) {
            expect(parseAnsi(`${esc('31')}a${esc(code)}b`)[1]).toEqual({ text: 'b' });
        }
    });

    it('sets bold and underline together, and clears each on its own', () => {
        expect(parseAnsi(`${esc('1;4')}a${esc('22')}b${esc('24')}c`)).toEqual([
            { text: 'a', bold: true, underline: true },
            { text: 'b', underline: true },
            { text: 'c' },
        ]);
    });

    it('drops backgrounds, inverse and extended colours, and leaves no text of them', () => {
        for (const codes of ['41', '7', '38;5;208', '38;2;1;2;3', '48;5;12', '49', '104']) {
            expect(parseAnsi(`${esc(codes)}chain`)).toEqual([{ text: 'chain' }]);
        }
        // The colour before an extended one stays.
        expect(parseAnsi(`${esc('33')}${esc('38;5;208')}x`)).toEqual([
            { text: 'x', role: '--syntax-attribute' },
        ]);
    });

    it('removes an unknown escape sequence from the text', () => {
        expect(parseAnsi('a\u001b[2Kb\u001b]0;title\u0007c')).toEqual([{ text: 'abc' }]);
    });

    it('reads an empty code as a reset', () => {
        expect(parseAnsi(`${esc('31')}a\u001b[mb`)).toEqual([
            { text: 'a', role: '--syntax-invalid' },
            { text: 'b' },
        ]);
    });
});

describe('stripAnsi', () => {
    it('removes a cut-off, an 8-bit and a two-byte escape, and stray controls', () => {
        expect(stripAnsi('red \u001b[31')).toBe('red ');
        expect(stripAnsi('\u001b(Bascii\u001b7 saved\u001b= keypad')).toBe('ascii saved keypad');
        expect(stripAnsi('bell\u0007 back\b del\u007f')).toBe('bell back del');
        expect(stripAnsi('a\u202eb\u2066c')).toBe('abc');
        expect(stripAnsi('tab\tkept')).toBe('tab\tkept');
        expect(stripAnsi('cut \u001b]8;;https://x')).toBe('cut ');
        expect(stripAnsi('lone \u001b')).toBe('lone ');
        expect(parseAnsi('\u009b31mred\u009b0m')).toEqual([
            { text: 'red', role: '--syntax-invalid' },
        ]);
    });

    it('draws a line feed as a mark and drops the other controls', () => {
        expect(logDisplayText('one\ntwo\r\nthree')).toBe('one\u21b5two\u21b5three');
        expect(logDisplayText('raw \u001b[31m')).toBe('raw [31m');
        expect(logDisplayText('tab\tkept')).toBe('tab\tkept');
    });

    it('leaves plain text', () => {
        expect(stripAnsi(`${esc('1;31')}Shelf B4${esc('0')} is locked`)).toBe('Shelf B4 is locked');
        expect(stripAnsi('Read 412 rows')).toBe('Read 412 rows');
    });
});
