import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classTokens } from './class-tokens.mjs';

const vue = (text, path = 'Chip.vue') => ({ path, text });
const ts = (text, path = 'Chip.tsx') => ({ path, text });
const tokensOf = (...files) => classTokens(files);

describe('classTokens, the class positions of a template', () => {
    it('reads a static class and a bound one, every utility as written', () => {
        const file = vue(
            '<template><i class="px-3 dark:hover:bg-primary/20 !z-50" :class="on ? \'ring-2\' : \'ring-inset\'" /></template>',
        );
        assert.deepEqual(tokensOf(file), [
            '!z-50',
            'dark:hover:bg-primary/20',
            'px-3',
            'ring-2',
            'ring-inset',
        ]);
    });

    it('keeps an arbitrary value whole, brackets, parentheses and all', () => {
        const file = vue(
            '<template><i class="[&_svg:not([class*=size-])]:size-4 shadow-[0_1px_color-mix(in_srgb,var(--brand)_4%,transparent)]" /></template>',
        );
        assert.deepEqual(tokensOf(file), [
            '[&_svg:not([class*=size-])]:size-4',
            'shadow-[0_1px_color-mix(in_srgb,var(--brand)_4%,transparent)]',
        ]);
    });

    it('reads cn(), a conditional, an object key and a template literal', () => {
        const file = vue(
            "<template><i :class=\"cn('a b', ok && 'c', { 'd e': ok }, `f ${ok ? 'g' : 'h'}`, props.class)\" /></template>",
        );
        assert.deepEqual(tokensOf(file), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    });

    it('does not read a comparison operand, a call argument or a property as a class', () => {
        const file = vue(
            "<template><i :class=\"cn(kind === 'caps' && 'font-bold', t('Save changes'), items.includes('x-1'), props.size)\" /></template>",
        );
        assert.deepEqual(tokensOf(file), ['font-bold']);
    });

    it('does not read prose: a comment, a test id, an aria string or the script', () => {
        const file = vue(
            [
                '<script setup lang="ts">',
                '// px-3 in a comment',
                "const note = 'z-50';",
                '</script>',
                '<template>',
                '<!-- ring-inset in a comment -->',
                '<i data-testid="mt-9" aria-label="opacity-25 hidden" class="flex" />',
                '</template>',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['flex']);
    });

    it('reads a part class prop (`container-class`) and not a data attribute', () => {
        const file = vue(
            '<template><Box :container-class="flush ? \'border-t\' : undefined" tone-class="px-1" data-x="mt-9" /></template>',
        );
        assert.deepEqual(tokensOf(file), ['border-t', 'px-1']);
    });
});

describe('classTokens, the class positions of a script', () => {
    it('reads className as a string, an expression and an object property', () => {
        const file = ts(
            [
                'export const A = () => <i className="px-3" />;',
                "export const B = () => <i className={cn('a', ok && 'b', className)} />;",
                "const props = { className: cn('c d'), other: 'not-a-class' };",
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['a', 'b', 'c', 'd', 'px-3']);
    });

    it('does not read prose in a script either', () => {
        const file = ts(
            [
                '// z-50 in a comment',
                "const label = 'px-3 mt-9';",
                'export const A = () => <i data-testid="gap-4" aria-label="flex hidden" className="block" />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['block']);
    });

    it('does not take a constant that merely ends in Class for a position', () => {
        const file = ts("export const menuRowClass = 'px-3 py-1';\n");
        assert.deepEqual(tokensOf(file), []);
    });
});

describe('classTokens, constants and variant maps of the family directory', () => {
    it('reads a string hoisted into a constant where it is used, once per use', () => {
        const inline = vue('<template><i class="a b" /><u class="a b" /></template>');
        const hoisted = ts(
            [
                "const PAIR = 'a b';",
                'export const X = () => <><i className={PAIR} /><u className={cn(PAIR)} /></>;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(hoisted), tokensOf(inline));
        assert.deepEqual(tokensOf(hoisted), ['a', 'a', 'b', 'b']);
    });

    it('reads a constant that is built with cn from another constant', () => {
        const file = vue(
            [
                '<script setup lang="ts">',
                "const BOX = 'a b';",
                "const BOX_INPUT = cn(BOX, 'c');",
                '</script>',
                '<template><i :class="BOX_INPUT" /></template>',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['a', 'b', 'c']);
    });

    it('reads a computed class and the function it calls, from another file', () => {
        const component = vue(
            [
                '<script setup lang="ts">',
                "import { limitClass } from './limit';",
                'const fieldClass = computed(() => cn(limitClass(state.value), attrs.class));',
                '</script>',
                '<template><i :class="fieldClass" /></template>',
            ].join('\n'),
        );
        const helper = ts(
            [
                'export function limitClass(state: string): string {',
                "    if (state === 'over') {",
                "        return 'bg-warning/10 border-destructive';",
                '    }',
                "    return '';",
                '}',
            ].join('\n'),
            'limit.ts',
        );
        assert.deepEqual(tokensOf(component, helper), ['bg-warning/10', 'border-destructive']);
    });

    it('reads a cva base and its variants but not its keys or defaultVariants', () => {
        const index = ts(
            [
                "export const chipVariants = cva('base-a', {",
                '    variants: {',
                "        size: { sm: 'text-sm', '2xl': 'text-2xl' },",
                '    },',
                "    defaultVariants: { size: 'sm' },",
                '});',
            ].join('\n'),
            'index.ts',
        );
        const component = ts(
            "export const Chip = ({ size }) => <i className={cn(chipVariants({ size: 'sm' }), className)} />;",
        );
        assert.deepEqual(tokensOf(component, index), ['base-a', 'text-2xl', 'text-sm']);
    });

    it('reads a variant map held in a constant, keys excluded', () => {
        const index = ts(
            [
                "export const tones = { neutral: 'bg-muted', 'x-ray': 'bg-card' };",
                "export const chipVariants = cva('inline-flex', { variants: { tone: tones }, defaultVariants: { tone: 'neutral' } });",
            ].join('\n'),
            'index.ts',
        );
        const component = ts(
            'export const Chip = ({ tone }) => <i className={chipVariants({ tone })} />;',
        );
        assert.deepEqual(tokensOf(component, index), ['bg-card', 'bg-muted', 'inline-flex']);
    });

    it('does not resolve a value that is only compared, nor a props object', () => {
        const file = vue(
            [
                '<script setup lang="ts">',
                "const props = defineProps<{ size?: 'default' | 'lg' }>();",
                "const state = computed(() => stateOf(props.size, 'ok'));",
                "function stateOf(a: string, b: string) { return 'none'; }",
                '</script>',
                "<template><i :class=\"cn(state === 'ok' && 'font-bold', props.size)\" /></template>",
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['font-bold']);
    });

    it('does not loop on a constant that names itself', () => {
        const file = ts("const A = cn(A, 'a');\nexport const X = () => <i className={A} />;\n");
        assert.deepEqual(tokensOf(file), ['a']);
    });
});

describe('classTokens, fix round 1', () => {
    const used = (declaration) =>
        tokensOf(ts(`${declaration}\nexport const X = () => <i className={cn(tone)} />;\n`));

    it('reads a constant that starts with an identifier: ternary, &&, ??, let', () => {
        assert.deepEqual(used("const tone = on ? 'ring-2 px-3' : 'px-2';"), [
            'px-2',
            'px-3',
            'ring-2',
        ]);
        assert.deepEqual(used("const tone = on && 'a';"), ['a']);
        assert.deepEqual(used("const tone = given ?? 'a';"), ['a']);
        assert.deepEqual(used("let tone = 'a b';"), ['a', 'b']);
    });

    it('does not read a comparison operand or a type argument as a class', () => {
        assert.deepEqual(used("const tone = kind === 'caps';"), []);
        assert.deepEqual(used("const tone = defineProps<{ size?: 'sm' | 'lg' }>();"), []);
    });

    it('counts the alternate of a ternary of two constants once', () => {
        const file = ts(
            [
                "const openClass = 'a b';",
                "const shutClass = 'c d';",
                'export const X = () => <i className={on ? openClass : shutClass} />;',
                'export const Y = () => <i className={cn(on ? openClass : shutClass)} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['a', 'a', 'b', 'b', 'c', 'c', 'd', 'd']);
    });

    it('counts a cva compound class: once, in a .ts and in a .vue script', () => {
        const compound = [
            "export const v = cva('base', {",
            "    variants: { size: { sm: 'text-sm' } },",
            "    compoundVariants: [{ size: 'sm', class: 'extra-a' }],",
            '});',
        ].join('\n');
        const component = ts('export const X = () => <i className={v({ size })} />;');
        assert.deepEqual(tokensOf(component, ts(compound, 'index.ts')), [
            'base',
            'extra-a',
            'text-sm',
        ]);
        const sfc = vue(
            `<script setup lang="ts">\n${compound}\n</script>\n<template><i :class="v({ size })" /></template>`,
        );
        assert.deepEqual(tokensOf(sfc), ['base', 'extra-a', 'text-sm']);
    });

    it('does not read a compound selector value nor a case label', () => {
        const file = ts(
            [
                "const v = cva('base', { compoundVariants: [{ size: 'sm', tone: 'x', class: 'extra' }] });",
                'function pick(state) {',
                '    switch (state) {',
                "        case 'over':",
                "            return 'text-red';",
                '    }',
                '    return pick2;',
                '}',
                'export const X = () => <i className={cn(v({}), pick(state))} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['base', 'extra', 'text-red']);
    });

    it('reads the keys of a resolved object as classes when it is used bare in cn', () => {
        const file = ts(
            "const st = { 'ring-2 px-3': on };\nexport const X = () => <i className={cn(st)} />;\n",
        );
        assert.deepEqual(tokensOf(file), ['px-3', 'ring-2']);
        const indexed = ts(
            "const st = { sm: 'px-1' };\nexport const X = () => <i className={cn(st[size])} />;\n",
        );
        assert.deepEqual(tokensOf(indexed), ['px-1']);
    });
});

describe('classTokens, fix round 2', () => {
    it('reads an unquoted key of a class object as a class', () => {
        assert.deepEqual(
            tokensOf(vue('<template><i :class="{ hidden: !open, \'px-3\': on }" /></template>')),
            ['hidden', 'px-3'],
        );
        assert.deepEqual(
            tokensOf(
                ts('export const X = () => <i className={cn({ hidden: x }, a && { flex: y })} />;'),
            ),
            ['flex', 'hidden'],
        );
    });

    it('does not read a cva variant name, default or compound selector as a class', () => {
        const index = ts(
            [
                "export const v = cva('base', {",
                "    variants: { size: { sm: 'text-sm' } },",
                "    defaultVariants: { size: 'sm' },",
                "    compoundVariants: [{ size: 'sm', class: 'extra' }],",
                '});',
            ].join('\n'),
            'index.ts',
        );
        const component = ts('export const X = () => <i className={v({ size })} />;');
        assert.deepEqual(tokensOf(component, index), ['base', 'extra', 'text-sm']);
    });

    it('does not resolve an identifier used as an index', () => {
        const file = ts(
            [
                "const tone = props.tone ?? 'neutral';",
                "const m = { a: 'px-1' };",
                'export const X = () => <i className={cn(m[tone])} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['px-1']);
    });

    it('does not resolve the value of a class object, which is a condition', () => {
        const file = ts(
            [
                "const state = on ? 'Open' : 'Shut';",
                "export const X = () => <i className={cn({ 'px-3': state })} />;",
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['px-3']);
    });
});

describe('classTokens, fix round 3', () => {
    it('reads an array a function returns, and one after a keyword', () => {
        const file = ts(
            [
                "function cls(on) { return ['px-3', on && 'ring-2']; }",
                'export const X = ({ on }) => <i className={cn(cls(on))} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['px-3', 'ring-2']);
        const sfc = vue(
            [
                '<script setup lang="ts">',
                "function cls(on) { return ['px-3', on && 'ring-2']; }",
                '</script>',
                '<template><i :class="cls(on)" /></template>',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(sfc), ['px-3', 'ring-2']);
    });

    it('does not resolve any identifier inside a class object value', () => {
        const file = ts(
            [
                "const state = on ? 'Open' : 'Shut';",
                "export const X = () => <i className={cn({ 'px-3': !state, a: x && state })} />;",
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['a', 'px-3']);
    });
});

describe('classTokens, fix round 4: a block is not an object', () => {
    it('reads every constant a block-body useMemo returns', () => {
        const file = ts(
            [
                "const o = 'a';",
                "const s = 'b';",
                'const c = useMemo(() => { return on ? o : s; }, [on]);',
                'export const X = () => <i className={cn(c)} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['a', 'b']);
    });

    it('reads every case of a block-body computed switch, and no label', () => {
        const sfc = (body) =>
            vue(
                [
                    '<script setup lang="ts">',
                    "const o = 'a';",
                    "const s = 'b';",
                    "const FOO = 'zz';",
                    `const c = computed(() => { ${body} });`,
                    '</script>',
                    '<template><i :class="c" /></template>',
                ].join('\n'),
            );
        assert.deepEqual(tokensOf(sfc("switch (k) { case 'x': return o; default: return s; }")), [
            'a',
            'b',
        ]);
        assert.deepEqual(tokensOf(sfc('switch (k) { default: return s; }')), ['b']);
        assert.deepEqual(tokensOf(sfc('switch (k) { case FOO: return o; }')), ['a']);
    });

    it('does not let a colon in an earlier statement hide what a block returns', () => {
        const used = (body) =>
            tokensOf(
                ts(
                    [
                        "const o = 'a';",
                        "const s = 'b';",
                        `const c = useMemo(() => { ${body} }, [on]);`,
                        'export const X = () => <i className={cn(c)} />;',
                    ].join('\n'),
                ),
            );
        assert.deepEqual(used('const n = on ? 1 : 2; return on ? o : s;'), ['a', 'b']);
        assert.deepEqual(used('if (n) return o; else { return on ? o : s; }'), ['a', 'a', 'b']);
        assert.deepEqual(used('try { return on ? o : s; } finally { n = 0; }'), ['a', 'b']);
        assert.deepEqual(used('const n = on ? 1 : 2; { return on ? o : s; }'), ['a', 'b']);
    });

    it('reads the keys of an object a block returns, and not its values', () => {
        const sfc = vue(
            [
                '<script setup lang="ts">',
                "const state = on ? 'Open' : 'Shut';",
                "const c = computed(() => { if (x) { return { 'px-3': state }; } return { hidden: !state }; });",
                '</script>',
                '<template><i :class="c" /></template>',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(sfc), ['hidden', 'px-3']);
    });

    it('reads only the first argument of computed and useMemo, not the dependencies', () => {
        const file = ts(
            [
                "const t = on ? 'a' : 'b';",
                'const c = useMemo(() => cn(t), [t]);',
                'export const X = () => <i className={c} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['a', 'b']);
    });
});

describe('classTokens, fix round 4: an index after a property name', () => {
    it('does not read a keyword that is a property name as the start of an array', () => {
        assert.deepEqual(
            tokensOf(ts("export const X = () => <i className={cn(sizes.default['px-9'])} />;")),
            [],
        );
        assert.deepEqual(
            tokensOf(ts("export const X = () => <i className={cn(sizes?.['px-9'])} />;")),
            [],
        );
    });
});

describe('classTokens, fix round 4: the declaration guard', () => {
    it('does not read a declaration written with two spaces as a position', () => {
        const file = ts(
            "const  fooClass = 'a';\nexport const X = () => <i className={fooClass} />;",
        );
        assert.deepEqual(tokensOf(file), ['a']);
    });
});

describe('classTokens, fix round 4: a declaration in a body is read where it is used', () => {
    it('reads a local constant once, where the body uses it', () => {
        const file = ts(
            [
                'function f(on) {',
                "    const label = 'Open';",
                "    const pad = on ? 'p-1' : 'p-2';",
                '    return `flex ${pad}`;',
                '}',
                'export const X = ({ on }) => <i className={f(on)} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['flex', 'p-1', 'p-2']);
    });

    it('does not read the name an assignment writes as a use of it', () => {
        const file = ts(
            [
                "function f(on) { let c = 'a'; if (on) c = 'b'; return c; }",
                'export const X = ({ on }) => <i className={f(on)} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['a', 'b']);
    });

    it('still reads a local declaration that holds no string of its own', () => {
        const file = ts(
            [
                "const padA = 'p-1';",
                "const padB = 'p-2';",
                'function f(on) { const pad = on ? padA : padB; return cn(pad); }',
                'export const X = ({ on }) => <i className={f(on)} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['p-1', 'p-2']);
    });

    it('reads a cn() declared inside a callback, where no name is resolved', () => {
        const file = ts(
            [
                "export const X = () => <i className={items.map((x) => { const c = cn('a'); return c; })} />;",
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['a']);
    });
});

describe('classTokens, fix round 5: a type is not a class', () => {
    it('reads the file-upload shape alike: annotated functions against plain booleans', () => {
        const sfc = vue(
            [
                '<script setup lang="ts">',
                "const hostAriaInvalid = (): boolean | 'true' | 'false' | undefined =>",
                "    attrs['aria-invalid'] as boolean | 'true' | 'false' | undefined;",
                "const hostInvalid = (): boolean => hostAriaInvalid() === true || hostAriaInvalid() === 'true';",
                'const isInvalid = (): boolean => tooLarge.value.length > 0 || hostInvalid();',
                '</script>',
                "<template><div :class=\"cn('flex', !isInvalid() && 'hover:border-primary')\" /></template>",
            ].join('\n'),
            'FileUpload.vue',
        );
        const tsx = ts(
            [
                "export function FileUpload({ 'aria-invalid': ariaInvalid }) {",
                "    const invalid = tooLarge.length > 0 || ariaInvalid === true || ariaInvalid === 'true';",
                "    return <div className={cn('flex', !invalid && 'hover:border-primary')} />;",
                '}',
            ].join('\n'),
            'FileUpload.tsx',
        );
        assert.deepEqual(tokensOf(sfc), ['flex', 'hover:border-primary']);
        assert.deepEqual(tokensOf(sfc), tokensOf(tsx));
    });

    it('does not read a literal after as or satisfies', () => {
        const used = (expression) =>
            tokensOf(ts(`const c = ${expression};\nexport const X = () => <i className={c} />;`));
        assert.deepEqual(used("on ? 'a' : ('b' as 'b' | 'c')"), ['a', 'b']);
        assert.deepEqual(used("{ sm: 'p-1' } satisfies Record<'sm' | 'lg', string>"), [
            'p-1',
            'sm',
        ]);
        assert.deepEqual(used("['a', 'b'] as const"), ['a', 'b']);
    });

    it('does not read a literal in a parameter, return or variable annotation', () => {
        const used = (declaration) =>
            tokensOf(ts(`${declaration}\nexport const X = () => <i className={f(on)} />;`));
        assert.deepEqual(
            used("const f = (s: 'sm' | 'lg', t?: 'x'): 'a' | 'b' => (s === 'sm' ? 'a' : 'b');"),
            ['a', 'b'],
        );
        assert.deepEqual(
            used(
                "const f = ({ s }: { s: 'sm' }): string => { let t: 'u' | 'v' = s; return 'a'; };",
            ),
            ['a'],
        );
        assert.deepEqual(
            used("function f(on) { const t: 'u' | 'v' = pick(on); return on ? 'a' : 'b'; }"),
            ['a', 'b'],
        );
    });

    it('does not read a type or interface declared in a body', () => {
        const file = ts(
            [
                'function f(on) {',
                "    type Tone = 'u' | 'v';",
                "    interface Shape { tone: 'w'; size: 'z' }",
                "    return 'a';",
                '}',
                'export const X = () => <i className={f(on)} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['a']);
    });

    it('still reads a ternary branch, an object value, a default and a case body', () => {
        const file = ts(
            [
                "const c = useMemo(() => { switch (k) { case 'x': return { 'px-3': on, k: on ? (a) : 'e' }; } return on ? (k) : 'b'; }, [k]);",
                "const g = (a = on ? 'd1' : 'd2') => a;",
                'export const X = () => <i className={cn(c, g())} />;',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['b', 'd1', 'd2', 'e', 'k', 'px-3']);
    });
});

describe('classTokens, a class property in a .vue script', () => {
    it('reads the property, through a constant, beside the template', () => {
        const file = vue(
            [
                '<script setup lang="ts">',
                "const BOX = 'ring-2 px-3';",
                "const attrs = { class: cn(BOX, 'mt-1') };",
                '</script>',
                '<template><i class="p-1" /></template>',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['mt-1', 'p-1', 'px-3', 'ring-2']);
    });

    it('adds nothing for an undefined default or an attrs.class read', () => {
        const file = vue(
            [
                '<script setup lang="ts">',
                'const props = withDefaults(defineProps<{ class?: string }>(), { class: undefined });',
                "const own = attrs.class ? 'ring-2' : 'p-9';",
                '</script>',
                '<template><i class="p-1" /></template>',
            ].join('\n'),
        );
        assert.deepEqual(tokensOf(file), ['p-1']);
    });
});

describe('classTokens, what a .vue script property match also reads', () => {
    it('reads a class: inside a string literal and a type member, as a .ts does', () => {
        const text = "const msg = \"{ class: 'ring-2 p-9' }\";\ntype T = { class: 'mt-4 z-50' };\n";
        const file = vue(`<script setup lang="ts">\n${text}</script>\n<template><i /></template>`);
        assert.deepEqual(tokensOf(file), ['mt-4', 'p-9', 'ring-2', 'z-50']);
        assert.deepEqual(tokensOf(ts(text)), ['mt-4', 'p-9', 'ring-2', 'z-50']);
    });
});
