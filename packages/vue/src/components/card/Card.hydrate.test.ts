import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import Card from './Card.vue';
import CardTitle from './CardTitle.vue';

const twoTitles = () =>
    h(Card, { href: '/parts' }, () => [
        h(CardTitle, { id: 'first' }, () => 'Parts on the shelf'),
        h(CardTitle, { id: 'second' }, () => 'Brake pads'),
    ]);

afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('Card, hydrating a link', () => {
    // Fails if: a title reads the claim during the first client render, so the client drops the
    // second title's link before hydration and Vue reports markup the server wrote and it did not.
    it('hydrates a linked card with two titles without a warning, and keeps one link', async () => {
        const html = await renderToString(createSSRApp(twoTitles));
        expect(html.match(/data-slot="card-link"/g)).toHaveLength(2);

        const messages: string[] = [];
        vi.spyOn(console, 'warn').mockImplementation((...args) => messages.push(args.join(' ')));
        vi.spyOn(console, 'error').mockImplementation((...args) => messages.push(args.join(' ')));

        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(twoTitles);
        app.config.warnHandler = (message) => messages.push(message);
        app.mount(host);
        await nextTick();
        await nextTick();

        expect(messages).toEqual([]);
        const links = host.querySelectorAll('[data-slot="card-link"]');
        expect(links).toHaveLength(1);
        expect(links[0]!.closest('#first')).not.toBeNull();
        expect(host.querySelector('#second')!.textContent).toBe('Brake pads');
        app.unmount();
    });

    // Fails if: the arrow or the word joiner before it differs between the server and the client.
    it('hydrates a linked card with an arrow without a warning', async () => {
        const card = () =>
            h(Card, { href: '/parts', arrow: true }, () => [
                h(CardTitle, () => 'Parts on the shelf'),
            ]);
        const html = await renderToString(createSSRApp(card));
        const messages: string[] = [];
        vi.spyOn(console, 'warn').mockImplementation((...args) => messages.push(args.join(' ')));
        vi.spyOn(console, 'error').mockImplementation((...args) => messages.push(args.join(' ')));
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(card);
        app.config.warnHandler = (message) => messages.push(message);
        app.mount(host);
        await nextTick();
        expect(messages).toEqual([]);
        expect(host.querySelectorAll('[data-slot="card-link-arrow"]')).toHaveLength(1);
        app.unmount();
    });
});
