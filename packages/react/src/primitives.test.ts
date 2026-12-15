import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * `radix-ui` is the headless primitive library of this package (ADR 0023), and only the eleven
 * families built on it may import it: the seven primitive families, `nav`, whose flyout panel
 * is built on the library's popover parts (ADR 0023's amendment), `date-picker`, whose field
 * draws the library's popover and, below 640px, its dialog as a sheet, `tooltip`, which draws
 * the library's tooltip parts, and `slider`, which draws the library's slider parts. A family
 * that composes one of them imports the brix family (`../dialog`), never the library, so a
 * behaviour difference stays in one place.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The families allowed to import `radix-ui`, as directories under `src/components/`. */
const PRIMITIVE_FAMILIES = [
    'checkbox',
    'switch',
    'tabs',
    'popover-panel',
    'dialog',
    'select',
    'menu',
    'nav',
    'date-picker',
    'tooltip',
    'slider',
];

/** Every module specifier `text` imports or re-exports, static or dynamic. */
function specifiers(text: string): string[] {
    const found: string[] = [];
    const patterns = [
        /\b(?:import|export)\s[^'"]*?\bfrom\s*['"]([^'"]+)['"]/g,
        /\bimport\s*['"]([^'"]+)['"]/g,
        /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    ];
    for (const pattern of patterns) {
        for (const [, specifier] of text.matchAll(pattern)) if (specifier) found.push(specifier);
    }
    return found;
}

/** `radix-ui` itself or any of its subpaths (`radix-ui/internal`). */
const isLibrary = (specifier: string): boolean =>
    specifier === 'radix-ui' || specifier.startsWith('radix-ui/');

/** What `file` (package-relative) breaks of the rule, given its text. */
function findings(file: string, text: string): string[] {
    const imported = specifiers(text);
    const out: string[] = [];
    const family = /^src\/components\/([^/]+)\//.exec(file)?.[1];
    if (!PRIMITIVE_FAMILIES.includes(family ?? '')) {
        for (const specifier of imported.filter(isLibrary))
            out.push(`${file} imports ${specifier}`);
    }
    for (const specifier of imported.filter((s) => s.startsWith('@radix-ui/'))) {
        out.push(`${file} imports ${specifier}`);
    }
    if (file === 'src/lib/Slot.tsx') {
        // `radix-ui`, its subpaths and `@radix-ui/*` are named by the two rules above already.
        const libraries = imported.filter(
            (s) =>
                !s.startsWith('.') && s !== 'react' && !isLibrary(s) && !s.startsWith('@radix-ui/'),
        );
        for (const specifier of libraries) {
            out.push(`${file} imports ${specifier}`);
        }
    }
    return out;
}

function sourceFiles(dir: string): string[] {
    const found: string[] = [];
    for (const entry of readdirSync(resolve(root, dir), { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) found.push(...sourceFiles(path));
        else if (/\.tsx?$/.test(entry.name)) found.push(path);
    }
    return found;
}

describe('the primitive library', () => {
    it('names a family that imports radix-ui from outside the eleven', () => {
        const text = "import { Dialog as DialogPrimitive } from 'radix-ui';";
        expect(findings('src/components/combobox/Combobox.tsx', text)).toEqual([
            'src/components/combobox/Combobox.tsx imports radix-ui',
        ]);
        expect(findings('src/lib/useThing.ts', text)).toEqual([
            'src/lib/useThing.ts imports radix-ui',
        ]);
        expect(findings('src/components/dialog/Dialog.tsx', text)).toEqual([]);
    });

    it('lets the nav family import it, for its flyout panel', () => {
        const text = "import { Popover as PopoverPrimitive } from 'radix-ui';";
        expect(findings('src/components/nav/NavFlyout.tsx', text)).toEqual([]);
    });

    it('lets the date-picker family import it, and no other date family', () => {
        const text =
            "import { Dialog as DialogPrimitive, Popover as PopoverPrimitive } from 'radix-ui';";
        expect(findings('src/components/date-picker/DateField.tsx', text)).toEqual([]);
        expect(findings('src/components/date-range-picker/DateRangePicker.tsx', text)).toEqual([
            'src/components/date-range-picker/DateRangePicker.tsx imports radix-ui',
        ]);
    });

    it('lets the tooltip family import it, for the tooltip parts', () => {
        const text = "import { Tooltip as TooltipPrimitive } from 'radix-ui';";
        expect(findings('src/components/tooltip/Tooltip.tsx', text)).toEqual([]);
    });

    it('names a per-primitive package, wherever it is imported', () => {
        const text =
            "import * as Popover from '@radix-ui/react-popover';\nimport('@radix-ui/react-slot');";
        expect(findings('src/components/popover-panel/PopoverPanel.tsx', text)).toEqual([
            'src/components/popover-panel/PopoverPanel.tsx imports @radix-ui/react-popover',
            'src/components/popover-panel/PopoverPanel.tsx imports @radix-ui/react-slot',
        ]);
    });

    it('names a library behind the package’s own Slot', () => {
        const text =
            "import { Slot } from 'radix-ui';\nimport { cloneElement } from 'react';\nimport { clsx } from 'clsx';";
        expect(findings('src/lib/Slot.tsx', text)).toEqual([
            'src/lib/Slot.tsx imports radix-ui',
            'src/lib/Slot.tsx imports clsx',
        ]);
        expect(findings('src/lib/Slot.tsx', "import { cn } from './cn';")).toEqual([]);
    });

    it('treats a subpath of radix-ui as the library', () => {
        const text = "import { Primitive } from 'radix-ui/internal';";
        expect(findings('src/components/combobox/Combobox.tsx', text)).toEqual([
            'src/components/combobox/Combobox.tsx imports radix-ui/internal',
        ]);
        expect(findings('src/components/dialog/Dialog.tsx', text)).toEqual([]);
    });

    // `Slot.tsx` is outside the eleven, so the first rule names a subpath there whether or not the
    // Slot rule would; what this case can catch is the Slot rule naming it a second time, which it
    // does the moment it stops leaving the library to the first rule.
    it('names a subpath under Slot once, not once per rule', () => {
        const text = "import { Primitive } from 'radix-ui/internal';";
        expect(findings('src/lib/Slot.tsx', text)).toEqual([
            'src/lib/Slot.tsx imports radix-ui/internal',
        ]);
    });

    it('reads a re-export as an import', () => {
        expect(findings('src/index.ts', "export { Dialog } from 'radix-ui';")).toEqual([
            'src/index.ts imports radix-ui',
        ]);
    });

    const files = sourceFiles('src');

    it('finds the sources it is meant to be checking', () => {
        expect(files).toContain('src/lib/Slot.tsx');
        expect(files).toContain('src/components/button/Button.tsx');
    });

    it('is imported only by the eleven families, never per primitive, and not by Slot', () => {
        const found = files
            .filter((file) => file !== 'src/primitives.test.ts')
            .flatMap((file) => findings(file, readFileSync(resolve(root, file), 'utf8')));
        expect(found).toEqual([]);
    });
});
