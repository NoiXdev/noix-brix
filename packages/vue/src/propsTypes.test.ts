import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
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
// module a consumer imports the component from: the root barrel, or the component's door. It is
// the interface the component's `defineProps` names, without the attributes it hands on, which
// `lib/passThrough.ts` types apart. Types are not runtime exports, so `entry.test.ts`'s pinned
// lists do not see them; this suite does, in two halves. The types below are checked by
// `pnpm typecheck`; the walk checks the entry modules' text against the API data.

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
            modelValue: '#0D4F4F',
            required: true,
            palette: [{ value: '#0D4F4F', label: 'Frame teal' }],
            labels: { colourPickerChoose: 'Choose the frame colour' },
        };
        const badge: IconPickerProps = { modelValue: '', label: 'Workshop badge' };
        expect([frame.required, badge.label]).toEqual([true, 'Workshop badge']);
        expectTypeOf<NonNullable<ColourPickerProps['modelValue']>>().toEqualTypeOf<string>();
        // @ts-expect-error a palette entry is a swatch, not a bare hex
        const wrong: ColourPickerProps = { palette: ['#0D4F4F'] };
        expect(wrong).toBeDefined();
    });

    it("keeps a generic component's own type parameter", () => {
        expectTypeOf<NonNullable<InputProps<number>['modelValue']>>().toEqualTypeOf<number>();
        expectTypeOf<NonNullable<InputProps['modelValue']>>().toEqualTypeOf<string | number>();
    });

    it("carries an engine part's props under the family's own name", () => {
        expectTypeOf<SelectContentProps>().toHaveProperty('portalTarget');
        expectTypeOf<SelectContentProps>().toHaveProperty('position');
    });

    it('exports a door family from its door', () => {
        expectTypeOf<DatePickerProps>().toHaveProperty('modelValue');
    });
});

const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8')) as {
    exports: Record<string, string>;
    peerDependenciesMeta: Record<string, { optional?: boolean }>;
};
const apiDir = resolve(__dirname, '../../../docs/api');
const families = readdirSync(apiDir)
    .filter((file) => file.endsWith('.json'))
    .map(
        (file) =>
            JSON.parse(readFileSync(resolve(apiDir, file), 'utf8')) as {
                family: string;
                vue?: { importPath: string; components: { name: string; importPath?: string }[] };
            },
    )
    .filter((data) => data.vue !== undefined);

/** The text of the module an import path names, through the package's `exports` map. */
function entrySource(importPath: string): string {
    const root = '@noix-dev/brix-vue';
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
            data.vue!.components.map((c) => [c.name, c.importPath ?? data.vue!.importPath]),
        ),
    )('exports %sProps beside the component, from %s', (name, importPath) => {
        const source = entrySource(importPath);
        expect(source).toMatch(new RegExp(`\\btype\\s+(?:\\{[^}]*\\b)?${name}Props\\b`));
    });
});

/**
 * Every `.ts` module the barrel or a door reaches, through relative `.ts` imports and re-exports:
 * a `.vue` file is not entered, because a consumer's plain `tsc`, behind a shim that declares a
 * `.vue` module's default export only, reads no further than that. With `components` it is entered
 * too, as a consumer's `vue-tsc` does.
 */
function reachedModules(targets = Object.values(pkg.exports), components = false): string[] {
    const starts = targets
        .filter((target): target is string => typeof target === 'string' && target.endsWith('.ts'))
        .map((target) => resolve(__dirname, '..', target));
    const seen = new Set<string>();
    const queue = [...starts];
    while (queue.length > 0) {
        const file = queue.shift()!;
        if (seen.has(file)) continue;
        seen.add(file);
        const text = readFileSync(file, 'utf8');
        for (const [, spec = ''] of text.matchAll(/\bfrom\s*'(\.[^']*)'/g)) {
            if ((spec.endsWith('.vue') && !components) || /\.(css|json)$/.test(spec)) continue;
            const base = resolve(dirname(file), spec);
            const found = [`${base}.ts`, resolve(base, 'index.ts'), base].find(
                (path) => existsSync(path) && statSync(path).isFile(),
            );
            if (found !== undefined) queue.push(found);
        }
    }
    return [...seen];
}

describe('the modules the barrel and the doors reach', () => {
    const modules = reachedModules();

    it('reaches the barrel, the doors and the families behind them', () => {
        expect(modules.length).toBeGreaterThan(200);
    });

    // A named import or re-export from a `.vue` file breaks a consumer's plain `tsc` behind a
    // default-only shim (TS2614), so a type the barrel or a door hands out lives in a `.ts`
    // module, a family's `props.ts` for its props types; only `default` is taken from a `.vue`.
    it.each(modules.map((file) => [file.slice(resolve(__dirname, '..').length + 1), file]))(
        '%s takes nothing but a default from a .vue file',
        (_, file) => {
            const text = readFileSync(file, 'utf8');
            const named = [
                ...text.matchAll(/\b(?:import|export)\b[^;]*?\{([^}]*)\}\s*from\s*'[^']+\.vue'/g),
            ]
                .map(([, names = '']) =>
                    names
                        .split(',')
                        .map((n) => n.trim())
                        .filter(Boolean),
                )
                .flat()
                .filter((name) => !/^default\s+as\s+\w+$/.test(name));
            expect(named).toEqual([]);
        },
    );
});

// A consumer installs an optional peer only for the door that needs it, and their `vue-tsc` reads
// every module the barrel reaches, a type-only import included. So a barrel module that names a
// door's library, or a module of a door that does, fails their type check (TS2307).
describe('the modules the barrel alone reaches', () => {
    const modules = reachedModules([pkg.exports['.']!], true);
    const peers = Object.entries(pkg.peerDependenciesMeta)
        .filter(([, meta]) => meta.optional === true)
        .map(([name]) => name);

    it('enters the components and knows the optional peers', () => {
        expect(modules.filter((file) => file.endsWith('.vue')).length).toBeGreaterThan(200);
        expect(peers).toContain('@tiptap/vue-3');
    });

    it('name no optional peer, not even for a type', () => {
        const named = modules.flatMap((file) => {
            const text = readFileSync(file, 'utf8');
            return [...text.matchAll(/^\s*(?:import|export|\})[^;'"]*\bfrom\s*'([^'.][^']*)'/gm)]
                .map(([, spec = '']) => spec)
                .filter((spec) =>
                    peers.some((peer) => spec === peer || spec.startsWith(`${peer}/`)),
                )
                .map((spec) => `${file.slice(__dirname.length + 1)}: ${spec}`);
        });
        expect(named).toEqual([]);
    });
});
