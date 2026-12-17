import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import Avatar from './Avatar.vue';
import AvatarGroup from './AvatarGroup.vue';
import PresenceChip from './PresenceChip.vue';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/**
 * The parts the usage example does not draw, which the examples' server suites therefore never
 * hydrate: a picture and a titled chip. Rendered to a string and hydrated from it in jsdom; any
 * warning, a hydration mismatch among them, fails.
 */
const Probe = {
    render: () =>
        h('div', [
            h(Avatar, {
                name: 'Nadia Kraus',
                presence: 'away',
                src: 'https://pictures.test/n.jpg',
            }),
            h(PresenceChip, {
                presence: 'busy',
                name: 'Finn Weber',
                src: 'https://pictures.test/f.jpg',
                until: '14:30',
                manual: true,
                title: 'Set at 09:12',
            }),
            h(AvatarGroup, {
                people: [
                    { name: 'Nadia Kraus', src: 'https://pictures.test/n.jpg' },
                    { name: 'Finn Weber' },
                ],
                summary: true,
            }),
        ]),
};

describe('presence under a server', () => {
    it('hydrates a picture and a titled chip without a warning', async () => {
        vi.stubGlobal('ResizeObserver', Observer);
        const html = await renderToString(createSSRApp(Probe));
        expect(html).toContain('data-slot="avatar-picture"');
        expect(html).toContain('tabindex="0"');
        const warn = vi.spyOn(console, 'warn');
        const error = vi.spyOn(console, 'error');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(Probe);
        app.config.warnHandler = (message) => console.warn(message);
        app.mount(host);
        await nextTick();
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        expect(host.querySelectorAll('[data-slot="avatar-picture"]')).toHaveLength(3);
        app.unmount();
    });
});
