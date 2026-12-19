// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import Card from './Card.vue';
import CardTitle from './CardTitle.vue';

describe('Card on a server', () => {
    // Fails if: a linked card's link appears only after the client mounts, or reads the document.
    it('draws the link in a server render', async () => {
        expect(typeof document).toBe('undefined');
        const html = await renderToString(
            createSSRApp(() =>
                h(Card, { href: '/parts' }, () => [h(CardTitle, () => 'Parts on the shelf')]),
            ),
        );
        expect(html).toContain('data-slot="card-link"');
        expect(html).toContain('href="/parts"');
    });

    // Fails if: the arrow is missing from the server's markup, or the word joiner is lost there.
    it('draws the arrow and its word joiner in a server render', async () => {
        const html = await renderToString(
            createSSRApp(() =>
                h(Card, { href: '/parts', arrow: true }, () => [
                    h(CardTitle, () => 'Parts on the shelf'),
                ]),
            ),
        );
        expect(html).toContain('data-slot="card-link-arrow"');
        expect(html).toContain('Parts on the shelf');
        // The joiner opens the arrow's hidden wrapper, which does not wrap.
        expect(html).toMatch(
            /<span (?=[^>]*aria-hidden="true")(?=[^>]*class="whitespace-nowrap")[^>]*>\u2060<svg[^>]*data-slot="card-link-arrow"/,
        );
    });
});
