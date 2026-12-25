// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import SaveBar from './SaveBar.vue';

// A server render runs `setup` and never unmounts, so a timer `setup` arms outlives the render
// and runs in whatever request the process serves next. The saved state's clock is the client's.

afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('SaveBar on a server', () => {
    it('draws the saved state and leaves no timer armed', async () => {
        expect(typeof document).toBe('undefined');
        vi.useFakeTimers();
        const html = await renderToString(createSSRApp(() => h(SaveBar, { state: 'saved' })));
        expect(html).toContain('Saved');
        expect(vi.getTimerCount()).toBe(0);
    });

    it('draws a persistent bar and its secondary slot, and warns about nothing', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const html = await renderToString(
            createSSRApp(() =>
                h(
                    SaveBar,
                    { state: 'clean', persistent: true, single: true, saveAndClose: true },
                    { secondary: () => h('button', 'Delete customer') },
                ),
            ),
        );
        expect(html).toContain('data-slot="save-bar-secondary"');
        expect(html).toContain('value="save-close"');
        expect(warn).not.toHaveBeenCalled();
    });
});
