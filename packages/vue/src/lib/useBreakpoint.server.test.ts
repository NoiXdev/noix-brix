// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createSSRApp, defineComponent, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { useBreakpoint } from './useBreakpoint';

// A server render has no `window` and no `document`: the composable must neither touch them nor
// throw, and must answer what it was told to.
function app(options?: { initial?: boolean }) {
    return createSSRApp(
        defineComponent({
            setup() {
                const wide = useBreakpoint('md', options);
                return () => h('span', String(wide.value));
            },
        }),
    );
}

describe('useBreakpoint on the server', () => {
    it('answers false without initial', async () => {
        expect(typeof window).toBe('undefined');
        expect(await renderToString(app())).toBe('<span>false</span>');
    });

    it('uses initial as the server value', async () => {
        expect(await renderToString(app({ initial: true }))).toBe('<span>true</span>');
    });
});
