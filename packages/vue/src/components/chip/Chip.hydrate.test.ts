import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import Chip from './Chip.vue';

afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/**
 * A static and a removable chip in a colour tone, which the usage example does not draw: rendered
 * to a string and hydrated from it in jsdom. The derived style is the colour's alone, so the
 * server writes what the client would; any warning, a hydration mismatch among them, fails.
 */
const Probe = {
    render: () =>
        h('div', [
            h(Chip, { label: 'Brakes', tone: { colour: '#f97316' } }),
            h(Chip, { label: 'Wheels', kind: 'removable', tone: { colour: '#0000ff' } }),
        ]),
};

describe('Chip under a server', () => {
    it('hydrates a colour tone without a warning', async () => {
        const html = await renderToString(createSSRApp(Probe));
        expect(html.match(/--brix-tone-wash:/g)).toHaveLength(2);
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
        expect(host.innerHTML).toBe(html);
        app.unmount();
    });
});
