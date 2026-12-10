import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';
import { normalise, splitTopLevel } from '../../../../tokens/src/css';
import SegmentedChoice from './SegmentedChoice.vue';

const options = [
    { value: 'shop', label: 'Workshop' },
    { value: 'all', label: 'Everyone (internal)' },
    { value: 'customer', label: 'Customer' },
];

const mounted: ReturnType<typeof mount>[] = [];

function mountChoice(
    over: {
        modelValue?: string;
        disabled?: boolean;
        options?: { value: string; label: string; disabled?: boolean }[];
    } = {},
) {
    const wrapper = mount(SegmentedChoice, {
        props: {
            modelValue: over.modelValue ?? 'shop',
            options: over.options ?? options,
            groupLabel: 'Visibility',
            disabled: over.disabled,
        },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

afterEach(() => {
    while (mounted.length > 0) {
        mounted.pop()?.unmount();
    }
});

describe('SegmentedChoice', () => {
    // The point of the component: every option is on screen, so choosing one
    // means seeing what you are choosing against.
    it('shows every option at once', () => {
        const wrapper = mountChoice();

        expect(wrapper.findAll('[role="radio"]').map((o) => o.text())).toEqual([
            'Workshop',
            'Everyone (internal)',
            'Customer',
        ]);
    });

    it('marks the chosen one and only that one', () => {
        const wrapper = mountChoice({ modelValue: 'all' });

        expect(
            wrapper
                .findAll('[role="radio"]')
                .filter((o) => o.attributes('aria-checked') === 'true')
                .map((o) => o.text()),
        ).toEqual(['Everyone (internal)']);
    });

    it('asks for the clicked option instead of choosing it itself', async () => {
        const wrapper = mountChoice();

        await wrapper.get('[data-testid="segmented-customer"]').trigger('click');

        expect(wrapper.emitted<[string]>('update:modelValue')!.at(-1)![0]).toBe('customer');
        // Still showing the old value: the caller owns it.
        expect(wrapper.get('[data-testid="segmented-shop"]').attributes('aria-checked')).toBe(
            'true',
        );
    });

    // A radiogroup, not a tab set — it picks a value, it does not swap panels.
    it('names the group, since it has no visible label', () => {
        expect(mountChoice().get('[role="radiogroup"]').attributes('aria-label')).toBe(
            'Visibility',
        );
    });

    // Two choices on one page can share a value ("all"), so each can name its own options.
    it('prefixes the option test ids when asked to', () => {
        const wrapper = mount(SegmentedChoice, {
            props: {
                modelValue: 'all',
                options,
                groupLabel: 'Visibility',
                testidPrefix: 'scope',
            },
        });

        expect(wrapper.find('[data-testid="scope-all"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="segmented-all"]').exists()).toBe(false);
    });

    it('chooses nothing while disabled', async () => {
        const wrapper = mountChoice({ disabled: true });

        await wrapper.get('[data-testid="segmented-customer"]').trigger('click');
        await wrapper
            .get('[data-testid="segmented-shop"]')
            .trigger('keydown', { key: 'ArrowRight' });

        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    describe('with the keyboard', () => {
        it('moves to the next option with the arrow keys and chooses it', async () => {
            const wrapper = mountChoice();

            await wrapper.get('[data-testid="segmented-shop"]').trigger('keydown', {
                key: 'ArrowRight',
            });

            expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['all']);
        });

        it('treats Down like Right and Up like Left', async () => {
            const wrapper = mountChoice({ modelValue: 'all' });
            const current = wrapper.get('[data-testid="segmented-all"]');

            await current.trigger('keydown', { key: 'ArrowDown' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['customer']);

            await current.trigger('keydown', { key: 'ArrowUp' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['shop']);
        });

        it('wraps from the last option to the first and back', async () => {
            const wrapper = mountChoice({ modelValue: 'customer' });
            await wrapper.get('[data-testid="segmented-customer"]').trigger('keydown', {
                key: 'ArrowRight',
            });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['shop']);

            await wrapper.get('[data-testid="segmented-customer"]').trigger('keydown', {
                key: 'ArrowLeft',
            });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['all']);
        });

        it('jumps to the ends with Home and End', async () => {
            const wrapper = mountChoice({ modelValue: 'all' });
            const current = wrapper.get('[data-testid="segmented-all"]');

            await current.trigger('keydown', { key: 'End' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['customer']);

            await current.trigger('keydown', { key: 'Home' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['shop']);
        });

        it('steps over a disabled option', async () => {
            const wrapper = mountChoice({
                options: [
                    { value: 'shop', label: 'Workshop' },
                    { value: 'all', label: 'Everyone (internal)', disabled: true },
                    { value: 'customer', label: 'Customer' },
                ],
            });

            await wrapper.get('[data-testid="segmented-shop"]').trigger('keydown', {
                key: 'ArrowRight',
            });

            expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['customer']);
        });

        it('moves focus to the option it chose', async () => {
            // The caller owns the value, so focus has to follow the key rather than the prop.
            const wrapper = mountChoice();
            (wrapper.get('[data-testid="segmented-shop"]').element as HTMLElement).focus();

            await wrapper.get('[data-testid="segmented-shop"]').trigger('keydown', {
                key: 'ArrowRight',
            });

            expect(document.activeElement).toBe(
                wrapper.get('[data-testid="segmented-all"]').element,
            );
        });

        it('is one tab stop: the chosen option, with the rest left to the arrow keys', () => {
            const wrapper = mountChoice({ modelValue: 'all' });

            expect(
                wrapper.findAll('[role="radio"]').map((o) => [o.text(), o.attributes('tabindex')]),
            ).toEqual([
                ['Workshop', '-1'],
                ['Everyone (internal)', '0'],
                ['Customer', '-1'],
            ]);
        });

        it('offers the first enabled option as the tab stop when nothing is chosen', () => {
            const wrapper = mountChoice({
                modelValue: '',
                options: [
                    { value: 'shop', label: 'Workshop', disabled: true },
                    { value: 'all', label: 'Everyone (internal)' },
                    { value: 'customer', label: 'Customer' },
                ],
            });

            expect(wrapper.findAll('[role="radio"]').map((o) => o.attributes('tabindex'))).toEqual([
                '-1',
                '0',
                '-1',
            ]);
        });

        it('ignores keys it has no use for', async () => {
            const wrapper = mountChoice();

            await wrapper.get('[data-testid="segmented-shop"]').trigger('keydown', { key: 'a' });
            await wrapper.get('[data-testid="segmented-shop"]').trigger('keydown', { key: 'Tab' });

            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });
    });

    // The wash behind the chosen option is 1.1-1.2:1 against the page, and its ink differs from
    // the others' by as little as 1.01:1 in one theme, so the wash alone does not say which is
    // chosen. The chosen option carries a primary edge, which clears 3:1 in every theme and mode.
    it('marks the chosen option with an edge as well as a wash', () => {
        const wrapper = mountChoice({ modelValue: 'all' });
        expect(wrapper.get('[data-testid="segmented-all"]').classes()).toContain('border-primary');
        expect(wrapper.get('[data-testid="segmented-shop"]').classes()).not.toContain(
            'border-primary',
        );
    });

    it('keeps its focus ring apart from the chosen fill, and names roles once', () => {
        const html = mountChoice().html();
        expect(html).toContain('focus-visible:ring-ring');
        expect(html).toContain('focus-visible:ring-offset-2');
        expect(html).toContain('focus-visible:ring-offset-background');
        expect(html).toContain('border-muted-foreground');
        // Any alpha, not just /50: a halved ring measures 1.79-3.92 against the page and a
        // thinner one is worse. `toContain` over `html()` would accept either as a substring.
        expect(html).not.toMatch(/ring-ring\/\d/);
        // A `dark:` variant that restates a role is the defect the port rules name. The one
        // here changes an *alpha*: the invalid halo, 1.38-1.44 against the page at /20 and
        // 1.95-2.15 at /40, which is the one case the rules allow, and it is measured.
        expect(html.match(/dark:[\w\-[\]./:]+/g)).toEqual([
            'dark:aria-invalid:ring-destructive/40',
        ]);
    });

    /**
     * The group is the bordered element and the one a `FormField` names, so an invalid value
     * marks the group rather than an option. This control had no invalid state at all, so a
     * field with an error printed the red message beside a control that looked fine. The edge
     * is full strength: `border-destructive/50` measured 2.34-2.72 against the page, under the
     * 3:1 an edge needs, against 4.90-7.50 for the full one.
     */
    it('draws an invalid edge on the group, at full strength', () => {
        const wrapper = mount(SegmentedChoice, {
            props: { modelValue: 'shop', options, groupLabel: 'Visible to' },
            attrs: { 'aria-invalid': 'true' },
        });
        mounted.push(wrapper);

        expect(wrapper.attributes('aria-invalid')).toBe('true');
        expect(wrapper.classes()).toContain('aria-invalid:border-destructive');
        expect(wrapper.classes()).toContain('aria-invalid:ring-3');
        expect(wrapper.classes().filter((c) => c.includes('border-destructive/'))).toEqual([]);
    });

    it('takes the page head padding of the density axis when it sits directly in a head', () => {
        // The root's slot must not take the options out of density's head rule: with the touch
        // size off, compact and dense draw them at 5px and 4px of block padding, as before it.
        const css = normalise(
            readFileSync(
                resolve(import.meta.dirname, '../../../../tokens/src/density.css'),
                'utf8',
            ),
        );
        // Media preludes are not selectors; the head rule sits outside every media block.
        const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(
            ([, prelude]) => !prelude!.trim().startsWith('@'),
        );
        for (const [level, padding] of [
            ['compact', '0.3125rem'],
            ['dense', '0.25rem'],
        ] as const) {
            const host = document.createElement('div');
            host.setAttribute('data-brix-page-density', level);
            document.body.append(host);
            const wrapper = mount(
                {
                    render: () =>
                        h('div', { 'data-brix-page-shape': '' }, [
                            h('header', { 'data-slot': 'page-head' }, [
                                h(SegmentedChoice, {
                                    modelValue: 'shop',
                                    options,
                                    groupLabel: 'Who sees it',
                                }),
                            ]),
                        ]),
                },
                { attachTo: host },
            );
            mounted.push(wrapper);
            const button = host.querySelector('[data-slot="segmented-choice-option"]')!;
            const found = rules
                .filter(([, prelude]) =>
                    splitTopLevel(prelude!.trim()).some((selector) => button.matches(selector)),
                )
                .map(([, , body]) => body!);
            expect(found.join(';'), level).toContain(`padding-block: ${padding}`);
        }
    });
});
