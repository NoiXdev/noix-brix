import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import Rating from './Rating.vue';

/** Every class on every element of the mounted tree, as one flat list. */
function allClasses(wrapper: VueWrapper): string[] {
    return [wrapper.element, ...wrapper.element.querySelectorAll('*')].flatMap((el) => [
        ...el.classList,
    ]);
}

const slider = (wrapper: VueWrapper) => wrapper.get('[role="slider"]');
const press = (wrapper: VueWrapper, key: string) => slider(wrapper).trigger('keydown', { key });

describe('Rating', () => {
    it('emits the clicked star value (1-based)', async () => {
        const wrapper = mount(Rating, { props: { modelValue: 3 } });
        await wrapper.get('[data-star="7"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([7]);
    });

    // The pointer's way back to none: the star that is already chosen is a toggle.
    it('clears the rating when the chosen star is clicked again', async () => {
        const wrapper = mount(Rating, { props: { modelValue: 3 } });
        await wrapper.get('[data-star="3"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[null]]);
    });

    it('rates, rather than clears, when the first star is clicked on an unrated control', async () => {
        const wrapper = mount(Rating, { props: { modelValue: null } });
        await wrapper.get('[data-star="1"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[1]]);
    });

    it('renders the correct filled count and emits nothing when readonly', async () => {
        const wrapper = mount(Rating, { props: { modelValue: 8, stars: 10, readonly: true } });
        expect(wrapper.findAll('[data-filled="true"]')).toHaveLength(8);
        expect(wrapper.find('[role="slider"]').exists()).toBe(false);
        await wrapper.get('[data-star="3"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('renders zero filled stars for a null value', () => {
        const wrapper = mount(Rating, { props: { modelValue: null, stars: 10 } });
        expect(wrapper.findAll('[data-filled="true"]')).toHaveLength(0);
        expect(wrapper.findAll('[data-star]')).toHaveLength(10);
    });

    describe('with the keyboard', () => {
        it('is one tab stop: the slider is focusable and the stars inside it are not', () => {
            const wrapper = mount(Rating, { props: { modelValue: 3 } });
            expect(slider(wrapper).attributes('tabindex')).toBe('0');
            for (const star of wrapper.findAll('button[data-star]')) {
                expect(star.attributes('tabindex')).toBe('-1');
            }
        });

        it.each(['ArrowRight', 'ArrowUp'])('%s adds a star', async (key) => {
            const wrapper = mount(Rating, { props: { modelValue: 5, stars: 10 } });
            await press(wrapper, key);
            expect(wrapper.emitted('update:modelValue')).toEqual([[6]]);
        });

        it.each(['ArrowLeft', 'ArrowDown'])('%s takes a star away', async (key) => {
            const wrapper = mount(Rating, { props: { modelValue: 5, stars: 10 } });
            await press(wrapper, key);
            expect(wrapper.emitted('update:modelValue')).toEqual([[4]]);
        });

        it('Home goes to none, as the slider minimum, and End to the last star', async () => {
            const wrapper = mount(Rating, { props: { modelValue: 5, stars: 10 } });
            await press(wrapper, 'Home');
            await press(wrapper, 'End');
            expect(wrapper.emitted('update:modelValue')).toEqual([[null], [10]]);
        });

        it.each(['ArrowLeft', 'ArrowDown', 'Backspace', 'Delete', 'Home'])(
            'takes one star back to none on %s',
            async (key) => {
                const wrapper = mount(Rating, { props: { modelValue: 1 } });
                await press(wrapper, key);
                expect(wrapper.emitted('update:modelValue')).toEqual([[null]]);
            },
        );

        it.each(['Backspace', 'Delete'])(
            '%s clears a rating from anywhere in the range',
            async (key) => {
                const wrapper = mount(Rating, { props: { modelValue: 7 } });
                await press(wrapper, key);
                expect(wrapper.emitted('update:modelValue')).toEqual([[null]]);
            },
        );

        it('says nothing when a key would not change the value', async () => {
            const atNone = mount(Rating, { props: { modelValue: null } });
            for (const key of ['ArrowLeft', 'ArrowDown', 'Home', 'Backspace', 'Delete']) {
                await press(atNone, key);
            }
            const atLast = mount(Rating, { props: { modelValue: 10, stars: 10 } });
            await press(atLast, 'ArrowRight');
            await press(atLast, 'End');
            expect(atNone.emitted('update:modelValue')).toBeUndefined();
            expect(atLast.emitted('update:modelValue')).toBeUndefined();
        });

        // Walking left on a rating nobody has given must not hand it one star.
        it('does not rate an unrated control when walking left or down', async () => {
            const wrapper = mount(Rating, { props: { modelValue: null } });
            await press(wrapper, 'ArrowLeft');
            await press(wrapper, 'ArrowDown');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('gives the first star to an unrated control on ArrowRight', async () => {
            const wrapper = mount(Rating, { props: { modelValue: null } });
            await press(wrapper, 'ArrowRight');
            expect(wrapper.emitted('update:modelValue')).toEqual([[1]]);
        });

        // An arrow key that the control uses must not also scroll the page; one it does not use
        // (Tab, a chorded arrow) must reach the browser untouched.
        it('claims its own keys and leaves every other one to the browser', () => {
            const wrapper = mount(Rating, { props: { modelValue: 5 } });
            const send = (init: KeyboardEventInit): boolean => {
                const event = new KeyboardEvent('keydown', {
                    bubbles: true,
                    cancelable: true,
                    ...init,
                });
                slider(wrapper).element.dispatchEvent(event);
                return event.defaultPrevented;
            };
            expect(send({ key: 'ArrowRight' })).toBe(true);
            expect(send({ key: 'Tab' })).toBe(false);
            expect(send({ key: 'a' })).toBe(false);
            expect(send({ key: 'ArrowRight', altKey: true })).toBe(false);
            expect(send({ key: 'ArrowRight', metaKey: true })).toBe(false);
            expect(wrapper.emitted('update:modelValue')).toEqual([[6]]);
        });

        it('hears the arrow keys from a star that a click has focused', async () => {
            const wrapper = mount(Rating, { props: { modelValue: 5 } });
            await wrapper.get('[data-star="2"]').trigger('keydown', { key: 'ArrowRight' });
            expect(wrapper.emitted('update:modelValue')).toEqual([[6]]);
        });

        it('has no key handler when readonly, and no tab stop either', () => {
            const wrapper = mount(Rating, { props: { modelValue: 5, readonly: true } });
            expect(wrapper.attributes('tabindex')).toBeUndefined();
            expect(wrapper.find('button').exists()).toBe(false);
        });

        it('announces its range, which starts at none', () => {
            const wrapper = mount(Rating, { props: { modelValue: 4, stars: 7 } });
            expect(slider(wrapper).attributes('aria-valuenow')).toBe('4');
            expect(slider(wrapper).attributes('aria-valuemin')).toBe('0');
            expect(slider(wrapper).attributes('aria-valuemax')).toBe('7');
            expect(slider(wrapper).attributes('aria-valuetext')).toBe('4 of 7');
        });

        // The unrated state is inside the declared range and is named in words.
        it('reports an unrated value inside its range, as "Not rated"', () => {
            const wrapper = mount(Rating, { props: { modelValue: null, stars: 5 } });
            const min = Number(slider(wrapper).attributes('aria-valuemin'));
            const now = Number(slider(wrapper).attributes('aria-valuenow'));
            const max = Number(slider(wrapper).attributes('aria-valuemax'));
            expect(now).toBeGreaterThanOrEqual(min);
            expect(now).toBeLessThanOrEqual(max);
            expect(slider(wrapper).attributes('aria-valuetext')).toBe('Not rated');
        });

        it('takes its value text from a caller', () => {
            const valueText = (value: number | null, stars: number): string =>
                value === null ? 'Nothing yet' : `${value}/${stars}`;
            const wrapper = mount(Rating, { props: { modelValue: 3, stars: 5, valueText } });
            expect(slider(wrapper).attributes('aria-valuetext')).toBe('3/5');
            expect(
                mount(Rating, { props: { modelValue: null, valueText } })
                    .get('[role="slider"]')
                    .attributes('aria-valuetext'),
            ).toBe('Nothing yet');
        });
    });

    describe('colour', () => {
        it('uses no fixed palette colour anywhere', () => {
            for (const props of [
                { modelValue: 4 },
                { modelValue: 4, readonly: true },
                { modelValue: null },
            ]) {
                const classes = allClasses(mount(Rating, { props }));
                expect(
                    classes.filter((c) =>
                        /(^|:)(bg|text|border|ring|fill|stroke)-(white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)/.test(
                            c,
                        ),
                    ),
                ).toEqual([]);
            }
        });

        // The roles already flip between light and dark, so a `dark:` twin beside one is a
        // role restated as a rung, which is exactly what the role was meant to replace.
        it('carries no dark: variant, editable or readonly', () => {
            for (const readonly of [false, true]) {
                const classes = allClasses(mount(Rating, { props: { modelValue: 4, readonly } }));
                expect(classes.filter((c) => c.startsWith('dark:'))).toEqual([]);
            }
        });

        it('draws a given star in the accent and a star not yet given in muted ink', () => {
            const wrapper = mount(Rating, { props: { modelValue: 2, stars: 3 } });
            expect(wrapper.get('[data-star="2"]').classes()).toContain('text-brand-alt');
            expect(wrapper.get('[data-star="3"]').classes()).toContain('text-muted-foreground');
            expect(wrapper.get('[data-star="3"]').classes()).not.toContain('text-brand-alt');
        });

        it('tells a given star from one not yet given by shape as well as colour', () => {
            const wrapper = mount(Rating, { props: { modelValue: 1, stars: 2, readonly: true } });
            expect(wrapper.get('[data-star="1"] svg').attributes('fill')).toBe('currentColor');
            expect(wrapper.get('[data-star="2"] svg').attributes('fill')).toBe('none');
        });

        it('rings the slider in the ring role, on a gap of the page background', () => {
            // `classes()` is a list of tokens, so these are exact matches and a halved
            // `focus-visible:ring-ring/50` is not one of them. The filter says so out loud,
            // because the same assertion over `html()` would accept it as a substring.
            const classes = slider(mount(Rating, { props: { modelValue: 3 } })).classes();
            expect(classes).toContain('focus-visible:ring-ring');
            expect(classes).toContain('focus-visible:ring-2');
            expect(classes).toContain('focus-visible:ring-offset-2');
            expect(classes).toContain('focus-visible:ring-offset-background');
            expect(classes.filter((c) => c.includes('ring-ring/'))).toEqual([]);
        });
    });

    describe('the star glyph', () => {
        it('is drawn by an internal icon, as an outline or filled', () => {
            const wrapper = mount(Rating, { props: { modelValue: 1, stars: 2 } });
            expect(wrapper.findAll('svg')).toHaveLength(2);
            expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true');
        });

        it('can be replaced through the icon slot, which is told which star it is drawing', () => {
            const wrapper = mount(Rating, {
                props: { modelValue: 2, stars: 3 },
                slots: {
                    icon: `<template #icon="{ value, filled }"><i :data-custom="value" :data-on="filled" /></template>`,
                },
            });
            expect(wrapper.findAll('svg')).toHaveLength(0);
            expect(wrapper.findAll('[data-custom]')).toHaveLength(3);
            expect(wrapper.get('[data-custom="2"]').attributes('data-on')).toBe('true');
            expect(wrapper.get('[data-custom="3"]').attributes('data-on')).toBe('false');
        });

        it('reaches the readonly stars as well', () => {
            const wrapper = mount(Rating, {
                props: { modelValue: 1, stars: 2, readonly: true },
                slots: {
                    icon: `<template #icon="{ value }"><i :data-custom="value" /></template>`,
                },
            });
            expect(wrapper.findAll('[data-custom]')).toHaveLength(2);
        });
    });

    describe('aria labels', () => {
        // The score is the slider's value text; naming the slider with it too would say it twice.
        it('names the editable slider without its score', () => {
            const wrapper = mount(Rating, { props: { modelValue: 4, stars: 10 } });
            expect(slider(wrapper).attributes('aria-label')).toBe('Rating');
            expect(slider(wrapper).attributes('aria-valuetext')).toBe('4 of 10');
        });

        it('defaults the group label on the readonly image root', () => {
            const wrapper = mount(Rating, { props: { modelValue: 8, stars: 10, readonly: true } });
            expect(wrapper.get('[role="img"]').attributes('aria-label')).toBe('Rating 8 of 10');
        });

        it('treats a null value as 0 in the readonly group label', () => {
            const wrapper = mount(Rating, {
                props: { modelValue: null, stars: 5, readonly: true },
            });
            expect(wrapper.get('[role="img"]').attributes('aria-label')).toBe('Rating 0 of 5');
        });

        it('defaults each star button label', () => {
            const wrapper = mount(Rating, { props: { modelValue: 2, stars: 5 } });
            expect(wrapper.get('[data-star="1"]').attributes('aria-label')).toBe('1 of 5');
            expect(wrapper.get('[data-star="5"]').attributes('aria-label')).toBe('5 of 5');
        });

        it('lets a visible label name the slider through aria-labelledby', () => {
            const wrapper = mount(Rating, {
                props: { modelValue: 2 },
                attrs: { 'aria-labelledby': 'service-label' },
            });
            expect(slider(wrapper).attributes('aria-labelledby')).toBe('service-label');
        });

        it('applies a custom groupLabel to the editable slider', () => {
            const groupLabel = (current: number, stars: number): string =>
                `Stars ${current} out of ${stars}`;
            const wrapper = mount(Rating, { props: { modelValue: 4, stars: 10, groupLabel } });
            expect(slider(wrapper).attributes('aria-label')).toBe('Stars 4 out of 10');
        });

        it('applies a custom groupLabel to the readonly image root', () => {
            const groupLabel = (current: number, stars: number): string =>
                `Stars ${current} out of ${stars}`;
            const wrapper = mount(Rating, {
                props: { modelValue: 8, stars: 10, readonly: true, groupLabel },
            });
            expect(wrapper.get('[role="img"]').attributes('aria-label')).toBe('Stars 8 out of 10');
        });

        it('applies a custom starLabel to every star button', () => {
            const starLabel = (value: number, stars: number): string => `Star ${value} of ${stars}`;
            const wrapper = mount(Rating, { props: { modelValue: 2, stars: 3, starLabel } });
            const labels = wrapper
                .findAll('button[data-star]')
                .map((star) => star.attributes('aria-label'));
            expect(labels).toEqual(['Star 1 of 3', 'Star 2 of 3', 'Star 3 of 3']);
        });

        /**
         * ARIA 1.2 marks `slider` *Children Presentational: True*, so a conforming screen
         * reader prunes the star buttons and never reads the names above. `aria-hidden`
         * states the pruning rather than relying on it — and it is what made `starLabel`
         * unable to affect anything a listener hears, three green tests notwithstanding.
         */
        it('hides the star buttons from assistive technology, which prunes them anyway', () => {
            const wrapper = mount(Rating, { props: { modelValue: 2, stars: 3 } });
            const stars = wrapper.findAll('button[data-star]');

            expect(stars).toHaveLength(3);
            for (const star of stars) {
                expect(star.attributes('aria-hidden')).toBe('true');
                // Hiding a focusable element would hide a tab stop; these are not ones.
                expect(star.attributes('tabindex')).toBe('-1');
            }
        });

        it('routes starLabel to the root, which is the element a reader does announce', () => {
            const starLabel = (value: number, stars: number): string => `Star ${value} of ${stars}`;

            expect(
                slider(mount(Rating, { props: { modelValue: 2, stars: 3, starLabel } })).attributes(
                    'aria-valuetext',
                ),
            ).toBe('Star 2 of 3');

            // "None" keeps its own wording rather than asking starLabel for a nought.
            expect(
                slider(
                    mount(Rating, { props: { modelValue: null, stars: 3, starLabel } }),
                ).attributes('aria-valuetext'),
            ).toBe('Not rated');

            // And an explicit valueText still wins over both.
            expect(
                slider(
                    mount(Rating, {
                        props: { modelValue: 2, stars: 3, starLabel, valueText: () => 'two' },
                    }),
                ).attributes('aria-valuetext'),
            ).toBe('two');
        });

        it('lets a static label win over groupLabel', () => {
            const groupLabel = (): string => 'from groupLabel';
            const editable = mount(Rating, {
                props: { modelValue: 4, label: 'Service quality', groupLabel },
            });
            const readonly = mount(Rating, {
                props: { modelValue: 4, readonly: true, label: 'Service quality', groupLabel },
            });
            expect(slider(editable).attributes('aria-label')).toBe('Service quality');
            expect(readonly.get('[role="img"]').attributes('aria-label')).toBe('Service quality');
        });
    });

    describe("a consumer's attributes and handlers", () => {
        it('runs a consumer keydown handler before the slider moves, and then the slider', async () => {
            const log: string[] = [];
            const wrapper = mount(Rating, {
                props: {
                    modelValue: 2,
                    'onUpdate:modelValue': () => log.push('model'),
                } as never,
                attrs: { onKeydown: (event: KeyboardEvent) => log.push(`consumer:${event.key}`) },
            });
            await press(wrapper, 'ArrowRight');
            expect(log).toEqual(['consumer:ArrowRight', 'model']);
        });

        it('runs every handler of an array before its own', async () => {
            const log: string[] = [];
            const wrapper = mount(Rating, {
                props: { modelValue: 2, 'onUpdate:modelValue': () => log.push('model') } as never,
                attrs: { onKeydown: [() => log.push('one'), () => log.push('two')] },
            });
            await press(wrapper, 'ArrowRight');
            expect(log).toEqual(['one', 'two', 'model']);
        });

        it('still moves after the consumer prevented the default', async () => {
            const wrapper = mount(Rating, {
                props: { modelValue: 2 },
                attrs: { onKeydown: (event: KeyboardEvent) => event.preventDefault() },
            });
            await press(wrapper, 'ArrowRight');
            expect(wrapper.emitted('update:modelValue')).toEqual([[3]]);
        });

        it('puts a consumer id and listener on the slider and on the read-only image', async () => {
            const clicks: string[] = [];
            const attrs = { id: 'quality', onClick: () => clicks.push('click') };
            const editable = mount(Rating, { props: { modelValue: 2 }, attrs });
            const readonly = mount(Rating, { props: { modelValue: 2, readonly: true }, attrs });
            expect(slider(editable).attributes('id')).toBe('quality');
            expect(readonly.get('[role="img"]').attributes('id')).toBe('quality');
            await readonly.get('[role="img"]').trigger('click');
            expect(clicks).toEqual(['click']);
        });
    });
});
