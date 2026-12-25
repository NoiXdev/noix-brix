import { mount } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import Card from './Card.vue';
import CardContent from './CardContent.vue';
import CardFooter from './CardFooter.vue';
import CardHeader from './CardHeader.vue';

/*
 * A flush card is drawn by a root attribute, and the parts read it through the card's group. The
 * root's block padding and gap are written twice, `data-flush:` and `data-[size=sm]:data-flush:`,
 * because the small size's own rule and the plain flush one are attribute rules of one reach, and
 * Tailwind emits the small size's last: with the plain one alone a small flush card kept its
 * padding. The compound rule is stronger, so no order can lose it, and these cases compile the
 * strings the parts render and read the rules that come out.
 */

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => wrapper?.unmount());

function draw(props: { size?: 'default' | 'sm'; flush?: boolean }) {
    wrapper = mount({
        components: { Card, CardHeader, CardContent, CardFooter },
        setup: () => ({ props }),
        template: `<Card v-bind="props"><CardHeader>Job</CardHeader><CardContent>Note</CardContent><CardFooter>Total</CardFooter></Card>`,
    });
    const rootEl = wrapper.element as HTMLElement;
    const part = (slot: string): HTMLElement =>
        rootEl.matches(`[data-slot="${slot}"]`)
            ? rootEl
            : (rootEl.querySelector(`[data-slot="${slot}"]`) as HTMLElement);
    return { root: part('card'), header: part('card-header'), content: part('card-content') };
}

/**
 * The declarations of every compiled rule whose selector contains all of `needles`, and none of
 * those written with a leading `!`.
 */
async function rulesWith(classes: string[], ...needles: string[]): Promise<string[]> {
    const compiler = await compile('@theme { --spacing: 4px; } @tailwind utilities;', {
        base: '/',
    });
    const css = compiler.build(classes);
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, selector]) =>
            needles.every((needle) =>
                needle.startsWith('!')
                    ? !selector!.includes(needle.slice(1))
                    : selector!.includes(needle),
            ),
        )
        .map(([, , body]) => body!.replace(/\s+/g, ' ').trim());
}

const classesOf = (...els: HTMLElement[]): string[] => els.flatMap((el) => [...el.classList]);

describe('Card flush', () => {
    it('writes the flag only when asked', () => {
        expect(draw({}).root.hasAttribute('data-flush')).toBe(false);
        wrapper!.unmount();
        const { root } = draw({ flush: true });
        expect(root.hasAttribute('data-flush')).toBe(true);
        expect(root.getAttribute('data-size')).toBe('default');
    });

    it('drops the root block padding and the gap, for the small size by a stronger rule', async () => {
        const { root: plainRoot } = draw({ flush: true });
        const plain = await rulesWith(classesOf(plainRoot), '[data-flush]', '!data-size');
        expect(plain).toContain('padding-block: 0px;');
        expect(plain).toContain('gap: 0px;');
        wrapper!.unmount();
        const { root } = draw({ size: 'sm', flush: true });
        const both = await rulesWith(classesOf(root), '[data-size="sm"]', '[data-flush]');
        expect(both).toContain('padding-block: 0px;');
        expect(both).toContain('gap: 0px;');
    });

    it('needs the compound rules because Tailwind emits the small size last', async () => {
        const { root } = draw({ size: 'sm', flush: true });
        const compiler = await compile('@theme { --spacing: 4px; } @tailwind utilities;', {
            base: '/',
        });
        const css = compiler.build(classesOf(root));
        const flushAt = css.indexOf(String.raw`.data-flush\:py-0[data-flush]`);
        const smAt = css.indexOf(String.raw`.data-\[size\=sm\]\:py-3[data-size="sm"]`);
        expect(flushAt).toBeGreaterThan(-1);
        // Equal reach, the later rule wins: the plain flush rule alone would lose to the size's.
        expect(smAt).toBeGreaterThan(flushAt);
    });

    it('gives the header its own block padding, 16px and 12px on a small card', async () => {
        const { header } = draw({ flush: true });
        const rules = await rulesWith(classesOf(header), '[data-flush]');
        expect(rules).toContain('padding-block: calc(var(--spacing) * 4);');
        const small = await rulesWith(classesOf(header), '[data-flush]', '[data-size="sm"]');
        expect(small).toContain('padding-block: calc(var(--spacing) * 3);');
    });

    it('gives the content room below it, and above it when it comes first', async () => {
        const { content } = draw({ flush: true });
        const rules = await rulesWith(classesOf(content), '[data-flush]');
        expect(rules).toContain('padding-bottom: calc(var(--spacing) * 4);');
        expect(rules).toContain('padding-top: calc(var(--spacing) * 4);');
        const small = await rulesWith(classesOf(content), '[data-flush]', '[data-size="sm"]');
        expect(small).toContain('padding-bottom: calc(var(--spacing) * 3);');
        expect(small).toContain('padding-top: calc(var(--spacing) * 3);');
    });

    it('leaves the footer as it was', () => {
        const { root } = draw({ flush: true });
        const footer = root.querySelector('[data-slot="card-footer"]')!;
        expect(footer.className).not.toContain('flush');
    });
});
