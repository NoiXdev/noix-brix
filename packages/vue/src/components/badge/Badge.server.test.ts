// @vitest-environment node
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';
import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { colourToneStyle } from '../../lib/toneColour';
import Badge from './Badge.vue';

/** The declarations of the first `style` attribute in `html`, by property name. */
function declarations(html: string): Record<string, string> {
    const style = /style="([^"]*)"/.exec(html)?.[1] ?? '';
    return Object.fromEntries(
        style
            .split(';')
            .map((each) => each.trim())
            .filter(Boolean)
            .map((each) => {
                const at = each.indexOf(':');
                return [each.slice(0, at).trim(), each.slice(at + 1).trim()];
            }),
    );
}

// A server render has no `document`: a colour tone is derived from the colour alone, so the server
// writes the five properties the client writes, and hydration finds them equal.
describe('Badge on the server', () => {
    it('renders a colour tone on a server with the same style as the client', async () => {
        expect(typeof document).toBe('undefined');
        const html = await renderToString(
            createSSRApp({
                render: () =>
                    h(Badge, { tone: { colour: '#f97316' }, dot: true }, () => 'Brake service'),
            }),
        );
        expect(html).toContain('data-tone="colour"');
        const client = colourToneStyle(toneFromColour('#f97316', { grounds: toneGrounds() }));
        expect(Object.keys(client)).toHaveLength(5);
        expect(declarations(html)).toEqual(client);
    });
});
