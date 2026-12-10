// @vitest-environment node
import { toast } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString, type SSRContext } from 'vue/server-renderer';
import { BlockingScreen, ToastHost, createPortalTarget } from './index';

// A server render has no element to aim at, so the target is a selector there: the plugin
// installs without touching `document`, and Vue writes what is teleported into the buffer the
// selector names, for the application's HTML to carry. In place, it is in the page's own markup.

afterEach(() => toast.clear());

async function render(target: string | null, root: () => unknown) {
    const app = createSSRApp({ render: root });
    app.use(createPortalTarget(target));
    const context: SSRContext = {};
    const html = await renderToString(app, context);
    return { html, teleports: (context.teleports ?? {}) as Record<string, string> };
}

describe('the portal target on the server', () => {
    it('writes the toast stack into the buffer its selector names', async () => {
        expect(typeof document).toBe('undefined');
        toast.success('Job saved');
        const { html, teleports } = await render('#frame', () => h(ToastHost));
        expect(teleports['#frame']).toContain('data-testid="toast-host"');
        expect(teleports.body).toBeUndefined();
        expect(html).not.toContain('toast-host');
    });

    it('writes the blocking screen’s overlay there too', async () => {
        const { teleports } = await render('#frame', () =>
            h(BlockingScreen, { title: 'Back shortly', mode: 'overlay' }),
        );
        expect(teleports['#frame']).toContain('data-slot="blocking-screen"');
    });

    it('draws an overlay in place in the page’s own markup', async () => {
        toast.success('Job saved');
        const { html, teleports } = await render(null, () => h('main', [h(ToastHost)]));
        expect(html).toContain('data-testid="toast-host"');
        expect(Object.values(teleports).join('')).not.toContain('toast-host');
    });
});
