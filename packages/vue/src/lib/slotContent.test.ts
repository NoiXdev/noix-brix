import { describe, expect, it } from 'vitest';
import { Comment, defineComponent, Fragment, h, Text } from 'vue';
import { hasContent } from './slotContent';

describe('hasContent', () => {
    it('is false for a slot that was not passed', () => {
        expect(hasContent(undefined)).toBe(false);
    });

    it('is false for a comment-only slot', () => {
        expect(hasContent(() => [h(Comment)])).toBe(false);
    });

    it('is false for whitespace-only text', () => {
        expect(hasContent(() => [h(Text, null, '  ')])).toBe(false);
    });

    it('is true for text with a character in it', () => {
        expect(hasContent(() => [h(Text, null, 'x')])).toBe(true);
    });

    it('walks a fragment and finds nothing in comments', () => {
        expect(hasContent(() => [h(Fragment, null, [h(Comment), h(Comment)])])).toBe(false);
    });

    it('walks a fragment and finds its text', () => {
        expect(hasContent(() => [h(Fragment, null, [h(Comment), h(Text, null, 'x')])])).toBe(true);
    });

    it('counts a component node as filled, even one that renders nothing', () => {
        // Pins the documented limitation: presence is judged on vnodes before any component
        // has rendered, so a component that renders nothing still counts as content.
        const Empty = defineComponent({ render: () => null });
        expect(hasContent(() => [h(Empty)])).toBe(true);
    });
});
