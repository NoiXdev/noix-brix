// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import ResultWindowTrigger from './ResultWindowTrigger.vue';

// The breakpoint is the stylesheet's, so a server's markup is right at every width of the window
// it does not know: both forms are in it, and nothing asks for a window or leaves a timer.

afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('ResultWindowTrigger on a server', () => {
    for (const props of [{}, { compact: true }, { compactBelow: 'lg' as const }]) {
        it(`draws ${JSON.stringify(props)} without a window, a warning or a timer`, async () => {
            expect(typeof document).toBe('undefined');
            vi.useFakeTimers();
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const html = await renderToString(
                createSSRApp(() =>
                    h(ResultWindowTrigger, { label: 'Search', keys: ['Ctrl', 'K'], ...props }),
                ),
            );
            expect(html).toContain('data-slot="result-window-trigger"');
            expect(html).toContain('>Search</span>');
            expect(html.includes('max-lg:sr-only')).toBe('compactBelow' in props);
            expect(html).not.toContain('data-slot="tooltip"');
            expect(warn).not.toHaveBeenCalled();
            expect(vi.getTimerCount()).toBe(0);
        });
    }
});
