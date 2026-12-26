import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import MenuContent from './MenuContent.vue';
import MenuItem from './MenuItem.vue';
import MenuRoot from './MenuRoot.vue';
import MenuTrigger from './MenuTrigger.vue';
import { menuItemDestructiveClass, menuItemHintClass } from './menuClasses';

/*
 * `tone="destructive"` is the destructive ink at rest only. Highlighted, the row's own
 * `data-highlighted:text-accent-foreground` has to win over it, because `--destructive` on the
 * `--accent` wash is 4.495 in kingfisher light. Both are `color` rules on one element, so a test
 * that reads class names passes whichever the browser applies: this suite compiles the row's
 * classes with the workspace's Tailwind and resolves `color` as the cascade does, in Tailwind's
 * rule order and in the reverse one.
 */

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

async function mountRow(item: Record<string, unknown> = {}) {
    const host = defineComponent({
        setup: () => () =>
            h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                h(MenuTrigger, null, () => 'open'),
                h(MenuContent, null, () => [
                    h(MenuItem, { 'data-testid': 'row', ...item }, () => [
                        h('span', 'Scrap the frame'),
                        h('span', { class: menuItemHintClass }, 'Del'),
                    ]),
                ]),
            ]),
    });
    mounted.push(mount(host, { attachTo: document.body }));
    await flushPromises();
    return document.body.querySelector<HTMLElement>('[data-testid="row"]')!;
}

interface Rule {
    selector: string;
    decls: Map<string, string>;
}

const THEME = `@theme inline {
    --color-destructive: var(--destructive); --color-accent: var(--accent);
    --color-accent-foreground: var(--accent-foreground); --color-ring: var(--ring);
    --color-popover-foreground: var(--popover-foreground);
}
@tailwind utilities;`;

async function compiled(element: Element): Promise<Rule[]> {
    const compiler = await compile(THEME, { base: '/' });
    const css = compiler.build([...element.classList]);
    const rules: Rule[] = [];
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const decls = new Map<string, string>();
        for (const decl of body!.split(';')) {
            const at = decl.indexOf(':');
            if (at > 0) decls.set(decl.slice(0, at).trim(), decl.slice(at + 1).trim());
        }
        rules.push({ selector: selector!.trim(), decls });
    }
    return rules;
}

/** Classes and attributes count alike, which is all these selectors hold. */
function specificity(selector: string): number {
    return (selector.match(/(?<!\\)\.|(?<!\\)\[/g) ?? []).length;
}

function resolve(element: Element, property: string, rules: Rule[]): string | undefined {
    let best: { score: number; value: string } | undefined;
    for (const rule of rules) {
        const value = rule.decls.get(property);
        if (value === undefined || rule.selector.startsWith(':')) continue;
        if (!element.matches(rule.selector)) continue;
        const score = specificity(rule.selector);
        if (!best || score >= best.score) best = { score, value };
    }
    return best?.value;
}

describe('MenuItem tone="destructive"', () => {
    it('draws the destructive ink at rest, and the ordinary row look around it', async () => {
        const row = await mountRow({ tone: 'destructive' });
        expect(row.classList.contains(menuItemDestructiveClass)).toBe(true);
        expect(row.classList.contains('data-highlighted:bg-accent')).toBe(true);
        expect(row.classList.contains('data-highlighted:ring-inset')).toBe(true);
    });

    it('draws no tone without the prop', async () => {
        const row = await mountRow();
        expect(row.classList.contains(menuItemDestructiveClass)).toBe(false);
    });

    it('takes the ordinary highlighted ink while highlighted, in either rule order', async () => {
        const row = await mountRow({ tone: 'destructive' });
        const rules = await compiled(row);
        for (const order of [rules, [...rules].reverse()]) {
            row.removeAttribute('data-highlighted');
            expect(resolve(row, 'color', order)).toBe('var(--destructive)');
            row.setAttribute('data-highlighted', '');
            expect(resolve(row, 'color', order)).toBe('var(--accent-foreground)');
            expect(resolve(row, 'background-color', order)).toBe('var(--accent)');
        }
    });

    it('takes no tone on a disabled row, only the usual fade', async () => {
        const row = await mountRow({ tone: 'destructive', disabled: true });
        expect(row.classList.contains(menuItemDestructiveClass)).toBe(false);
        expect(row.classList.contains('data-disabled:opacity-50')).toBe(true);
        expect(row.getAttribute('aria-disabled')).toBe('true');
    });

    it('changes nothing the row is named by, and writes no attribute of its own', async () => {
        const plain = await mountRow();
        const plainName = plain.textContent;
        const plainAttributes = plain.getAttributeNames().sort();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        const toned = await mountRow({ tone: 'destructive' });
        expect(toned.textContent).toBe(plainName);
        expect(toned.getAttribute('role')).toBe('menuitem');
        expect(toned.hasAttribute('aria-label')).toBe(false);
        expect(toned.hasAttribute('tone')).toBe(false);
        expect(toned.getAttributeNames().sort()).toEqual(plainAttributes);
    });

    it('lets a consumer class win over the tone', async () => {
        const row = await mountRow({ tone: 'destructive', class: 'text-foreground' });
        expect(row.classList.contains(menuItemDestructiveClass)).toBe(false);
        expect(row.classList.contains('text-foreground')).toBe(true);
    });
});
