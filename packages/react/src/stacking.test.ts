// @vitest-environment node
// This walk reads files and matches text; nothing here renders anything.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The stacking scale is recorded in ADR 0018. This walks every `.ts` and `.tsx` under this
 * package's `src` and checks that each `z-` layer a source NAMES is on that scale. It is the
 * Vue package's suite of the same name, restated over this package's files.
 *
 * It reads names, not drawings: the text is scanned raw, so a docblock that says `z-[55]`
 * matches exactly like a class that draws it. A comment naming an off-scale layer fails here,
 * a false alarm, not a false pass. A layer declared in a stylesheet is not read.
 *
 * The walk is held to a component file that exists (`Button.tsx`) and to the scale itself,
 * which is what keeps it from passing vacuously: a renamed folder or a bad glob would leave
 * every check below reading nothing, and the first component that names a layer is read.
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

        return /\.tsx?$/.test(name) && path !== fileURLToPath(import.meta.url) ? [path] : [];
    });
}

describe('the stacking scale', () => {
    it('walks the source files under packages/react/src', () => {
        expect(sources(here).map((path) => relative(here, path))).toContain(
            join('components', 'button', 'Button.tsx'),
        );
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
