import { describe, expect, it } from 'vitest';
import { rowPanelId } from './panelId';

describe('rowPanelId', () => {
    it('tells a number key from the string of the same digits', () => {
        expect(rowPanelId('t', 1)).not.toBe(rowPanelId('t', '1'));
    });

    it('leaves no whitespace in the id', () => {
        expect(rowPanelId('t', 'a b')).not.toMatch(/\s/);
    });

    it('keeps two keys apart when one spells the other escaped', () => {
        expect(rowPanelId('t', 'a:b')).not.toBe(rowPanelId('t', 'a_3ab'));
    });

    it('gives one key a different id under each scope', () => {
        expect(rowPanelId('one', 7)).not.toBe(rowPanelId('two', 7));
    });

    it('uses only characters an id can hold, scope included', () => {
        expect(rowPanelId('«r1»', 'a b/ü:€')).toMatch(/^[A-Za-z0-9_-]+$/);
        expect(rowPanelId(':r1:', 42)).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it('gives the same id for the same scope and key', () => {
        expect(rowPanelId('t', 'x-1')).toBe(rowPanelId('t', 'x-1'));
    });

    it('keeps a space then a digit apart from the character whose code point reads alike', () => {
        expect(rowPanelId('t', ' 0')).not.toBe(rowPanelId('t', '\u0200'));
    });

    it('keeps a letter after an escape apart from a longer code point', () => {
        expect(rowPanelId('t', '\u00e9a')).not.toBe(rowPanelId('t', '\u0e9a'));
    });

    it('escapes a character outside the basic plane as one code point', () => {
        const id = rowPanelId('t', '\u{1F6B2}');
        expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
        expect(id).not.toBe(rowPanelId('t', '\u{1F6B3}'));
    });

    it('gives the empty key an id of its own', () => {
        expect(rowPanelId('t', '')).toMatch(/^[A-Za-z0-9_-]+$/);
        expect(rowPanelId('t', '')).not.toBe(rowPanelId('t', '_'));
        expect(rowPanelId('t', '')).not.toBe(rowPanelId('t', 0));
    });

    it('cannot let a scope run into the key part', () => {
        expect(rowPanelId('a-panel-s-b', 'c')).not.toBe(rowPanelId('a', 'b-panel-s-c'));
    });
});
