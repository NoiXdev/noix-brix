import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { DatePickerProps } from './components/date-picker';
import type {
    ButtonProps,
    ButtonSize,
    ButtonVariant,
    CardTitleSize,
    ColourPickerProps,
    IconPickerProps,
    InputProps,
    SelectContentProps,
} from './index';

// The props type of every public component is exported beside it, as `<Name>Props`, from the
// module a consumer imports the component from: the root barrel, or the component's door, under
// the Vue package's name (`parity:check` holds the two lists of names equal). Types are not
// runtime exports, so `entry.test.ts`'s pinned lists do not see them; this suite does, in two
// halves. The types below are checked by `pnpm typecheck`; the walk checks the entry modules'
// text against the API data.

describe('the props types, as a consumer reads them', () => {
    it("types Button's variant and size by the unions the package exports", () => {
        expectTypeOf<ButtonVariant>().toEqualTypeOf<
            | 'default'
            | 'outline'
            | 'secondary'
            | 'ghost'
            | 'destructive'
            | 'destructive-solid'
            | 'warning'
            | 'link'
            | 'brand'
        >();
        expectTypeOf<ButtonSize>().toEqualTypeOf<
            'default' | 'xs' | 'sm' | 'lg' | 'xl' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg'
        >();
        expectTypeOf<NonNullable<ButtonProps['variant']>>().toEqualTypeOf<ButtonVariant>();
        expectTypeOf<NonNullable<ButtonProps['size']>>().toEqualTypeOf<ButtonSize>();
        expectTypeOf<NonNullable<ButtonProps['disabledReason']>>().toEqualTypeOf<string>();
        expectTypeOf<CardTitleSize>().toEqualTypeOf<
            'auto' | 'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl'
        >();
    });

    it('types the two pickers a wrapper hands its own palette, symbols and words to', () => {
        const frame: ColourPickerProps = {
            value: '#0D4F4F',
            required: true,
            palette: [{ value: '#0D4F4F', label: 'Frame teal' }],
            labels: { colourPickerChoose: 'Choose the frame colour' },
        };
        const badge: IconPickerProps = { value: '', label: 'Workshop badge' };
        expect([frame.required, badge.label]).toEqual([true, 'Workshop badge']);
        expectTypeOf<NonNullable<ColourPickerProps['value']>>().toEqualTypeOf<string>();
        // @ts-expect-error a palette entry is a swatch, not a bare hex
        const wrong: ColourPickerProps = { palette: ['#0D4F4F'] };
        expect(wrong).toBeDefined();
    });

    it("types an input's own props beside the element's", () => {
        expectTypeOf<InputProps>().toHaveProperty('size');
        expectTypeOf<InputProps>().toHaveProperty('placeholder');
        // The Vue package's type parameter: `InputProps<number>` compiles in both packages.
        expectTypeOf<InputProps<number>>().toEqualTypeOf<InputProps>();
    });

    it("carries an engine part's props under the family's own name", () => {
        expectTypeOf<SelectContentProps>().toHaveProperty('portalTarget');
        expectTypeOf<SelectContentProps>().toHaveProperty('position');
    });

    it('exports a door family from its door', () => {
        expectTypeOf<DatePickerProps>().toHaveProperty('value');
    });
});

const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8')) as {
    exports: Record<string, string>;
};
const apiDir = resolve(__dirname, '../../../docs/api');
const families = readdirSync(apiDir)
    .filter((file) => file.endsWith('.json'))
    .map(
        (file) =>
            JSON.parse(readFileSync(resolve(apiDir, file), 'utf8')) as {
                family: string;
                react?: { importPath: string; components: { name: string; importPath?: string }[] };
            },
    )
    .filter((data) => data.react !== undefined);

/** The text of the module an import path names, through the package's `exports` map. */
function entrySource(importPath: string): string {
    const root = '@noix-dev/brix-react';
    const key = importPath === root ? '.' : `.${importPath.slice(root.length)}`;
    const target = pkg.exports[key];
    if (target === undefined) throw new Error(`${importPath}: not in the exports map`);
    return readFileSync(resolve(__dirname, '..', target), 'utf8');
}

describe('every public component', () => {
    it('reads a family for every API data file', () => {
        expect(families.length).toBeGreaterThan(100);
    });

    it.each(
        families.flatMap((data) =>
            data.react!.components.map((c) => [c.name, c.importPath ?? data.react!.importPath]),
        ),
    )('exports %sProps beside the component, from %s', (name, importPath) => {
        const source = entrySource(importPath);
        expect(source).toMatch(new RegExp(`\\btype\\s+(?:\\{[^}]*\\b)?${name}Props\\b`));
    });
});
