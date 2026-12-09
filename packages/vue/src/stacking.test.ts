// @vitest-environment node
// This walk reads files and matches text; nothing here mounts anything, and the package's
// config sets jsdom for every suite, so the environment is overridden per file rather than
// paid for.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The stacking scale is recorded in ADR 0018. This walks every `.vue` and `.ts` under the ui
 * package's `src` and checks that each `z-` layer a source NAMES is on that scale.
 *
 * It reads names, not drawings: the text is scanned raw, so a docblock that says `z-[55]`
 * matches exactly like a class that draws it. That is deliberate. Parsing only class strings
 * would need a second parser and would miss a layer written into a `cva` variant. The price is
 * that a comment naming an off-scale layer fails here, a false alarm, not a false pass. A layer
 * in any Tailwind spelling is matched (see LAYER); what is not read is listed in the ADR.
 *
 * Not covered: a layer declared in a stylesheet. No CSS file declares one today; the ADR says
 * so, and says that one added later would escape this test.
 */
const here = dirname(fileURLToPath(import.meta.url));
const adr = resolve(here, '../../../docs/decisions/0018-stacking-order.md');

const ALLOWED = new Set([10, 20, 30, 40, 45, 50, 55, 60, 70]);
// Every spelling Tailwind accepts for a z-index layer, and the prose a layer can sit in:
// `z-50` and `z-[55]`; the important modifier in front or behind (`!z-70`, `z-70!`, and the
// older `!-z-70`); the negative form (`-z-70`); and a layer followed by punctuation
// (`z-70,` `z-70.` `(z-70)`). `z-[70px]` is not a layer and does not match.
const LAYER = /(?:^|[\s'"`:(,])!?(-?)z-(?:\[(\d+)\]|(\d+))!?(?=$|[\s'"`),.;])/g;

/** Every layer `text` names, as numbers. A negative layer is negative, so it is never on the scale. */
function layers(text: string): number[] {
    return [...text.matchAll(LAYER)].map((m) => Number(`${m[1]}${m[2] ?? m[3]}`));
}

const spell = (layer: number): string => (layer < 0 ? `-z-${-layer}` : `z-${layer}`);

function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sources(path);

        return (name.endsWith('.ts') || name.endsWith('.vue')) &&
            path !== fileURLToPath(import.meta.url)
            ? [path]
            : [];
    });
}

describe('the stacking scale', () => {
    it('walks more than 50 source files under packages/vue/src', () => {
        expect(sources(here).length).toBeGreaterThan(50);
    });

    it('sees an arbitrary value as well as a named one', () => {
        expect(layers('class="z-[99] z-33"')).toEqual([99, 33]);
    });

    it('sees the important modifier in front and behind', () => {
        expect(layers('class="foo !z-70 bar"')).toEqual([70]);
        expect(layers('class="z-70!"')).toEqual([70]);
        expect(layers('class="!z-[71]"')).toEqual([71]);
    });

    it('sees the important modifier in either order around a negative layer', () => {
        expect(layers('class="-z-70!"')).toEqual([-70]);
        expect(layers('class="!-z-70"')).toEqual([-70]);
        expect(layers('class="md:!-z-70"')).toEqual([-70]);
    });

    it('reads a negative layer as negative, so it is never on the scale', () => {
        expect(layers('class="-z-70"')).toEqual([-70]);
        expect(layers('class="focus:-z-10"')).toEqual([-10]);
        expect(ALLOWED.has(layers('class="-z-10"')[0] ?? 0)).toBe(false);
    });

    it('sees a layer bounded by punctuation in prose', () => {
        expect(layers('(z-70)')).toEqual([70]);
        expect(layers('a z-70, b')).toEqual([70]);
        expect(layers('the z-70.')).toEqual([70]);
    });

    it('does not take a length or a longer name for a layer', () => {
        expect(layers('class="z-[70px] z-70px foo-z-70 z-index"')).toEqual([]);
    });

    it('names, in every source, only layers on the recorded scale', () => {
        const found = sources(here).flatMap((file) =>
            layers(readFileSync(file, 'utf8'))
                .filter((layer) => !ALLOWED.has(layer))
                .map((layer) => `${relative(here, file)} names ${spell(layer)}`),
        );
        expect(
            found,
            'a layer outside the scale recorded in docs/decisions/0018-stacking-order.md. ' +
                'Put the layer on that scale and in ALLOWED above, in the same change, or ' +
                'rewrite the source to name one that is already on it — the walk reads what a ' +
                'source names, so a comment counts.',
        ).toEqual([]);
    });

    it('reaches ToastHost.vue and finds the toast layer in it', () => {
        const toastHost = join(here, 'components/toast/ToastHost.vue');
        expect(sources(here)).toContain(toastHost);
        expect(layers(readFileSync(toastHost, 'utf8'))).toContain(55);
    });

    it('puts a screen that blocks the whole application at 70, and adds no other rung', () => {
        expect([...ALLOWED].sort((a, b) => a - b)).toEqual([10, 20, 30, 40, 45, 50, 55, 60, 70]);
        for (const layer of [65, 75, 80, 90, 100]) {
            expect(ALLOWED.has(layer), spell(layer)).toBe(false);
        }
    });

    it('records in the ADR exactly the layers the test allows', () => {
        const rows = [...readFileSync(adr, 'utf8').matchAll(/^\|\s*(\d+)\s*\|/gm)].map((m) =>
            Number(m[1]),
        );
        expect(rows.sort((a, b) => a - b)).toEqual([...ALLOWED].sort((a, b) => a - b));
    });
});
