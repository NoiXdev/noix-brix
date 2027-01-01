import { describe, expect, it } from 'vitest';
import { ariaShortcut, copyShortcutKeys, shortcutKeys } from '../index';

describe('shortcutKeys', () => {
    it('draws the keys of an Apple keyboard, in the order Apple writes them', () => {
        expect(shortcutKeys('Mod-b', 'macOS')).toEqual(['⌘', 'B']);
        expect(shortcutKeys('Mod-Shift-7', 'MacIntel')).toEqual(['⇧', '⌘', '7']);
        expect(shortcutKeys('Mod-Alt-1', 'iPad')).toEqual(['⌥', '⌘', '1']);
    });

    it('draws Ctrl anywhere else', () => {
        expect(shortcutKeys('Mod-b', 'Win32')).toEqual(['Ctrl', 'B']);
        expect(shortcutKeys('Mod-Shift-7', 'Linux')).toEqual(['Ctrl', 'Shift', '7']);
        expect(shortcutKeys('Mod-Alt-c', '')).toEqual(['Ctrl', 'Alt', 'C']);
    });

    it('is what the copy hint reads', () => {
        expect(copyShortcutKeys('macOS')).toEqual(['⌘', 'C']);
        expect(copyShortcutKeys('Win32')).toEqual(['Ctrl', 'C']);
    });
});

describe('ariaShortcut', () => {
    it('words the shortcut for assistive technology', () => {
        expect(ariaShortcut('Mod-b', 'macOS')).toBe('Meta+B');
        expect(ariaShortcut('Mod-Shift-7', 'Win32')).toBe('Control+Shift+7');
    });
});
