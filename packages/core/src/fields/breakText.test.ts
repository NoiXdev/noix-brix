import { describe, expect, it } from 'vitest';
import { breakText } from './breakText';

describe('breakText', () => {
    it.each([
        ['front_wheel_truing_stand', ['front_', 'wheel_', 'truing_', 'stand']],
        ['stand-2.workshop.example', ['stand-', '2.', 'workshop.', 'example']],
        ['jobs/1042/photos', ['jobs/', '1042/', 'photos']],
        ['front__wheel', ['front__', 'wheel']],
        ['.env', ['.env']],
        ['trailing_', ['trailing_']],
        ['spoke', ['spoke']],
        ['two words', ['two words']],
        ['...', ['...']],
        ['', ['']],
    ])('splits %j after its separators', (text, pieces) => {
        expect(breakText(text)).toEqual(pieces);
        expect(breakText(text).join('')).toBe(text);
    });
});
