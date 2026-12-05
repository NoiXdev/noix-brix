import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import SwitchStrip from './SwitchStrip.vue';

enableAutoUnmount(afterEach);

const options = [
    { id: 'a', label: 'Alpha' },
    { id: 'b', label: 'Bravo' },
    { id: 'c', label: 'Charlie' },
];

const entry = (wrapper: ReturnType<typeof mount>, name: string, id: string) =>
    wrapper.get(`[data-testid="${name}-${id}"]`);

describe('SwitchStrip, picking one of n', () => {
    // Reddened by a strip that marks every entry, none, or the wrong one as chosen.
    it('marks exactly the chosen entry and no other', () => {
        const strip = mount(SwitchStrip, { props: { name: 'pos', options, modelValue: 'b' } });

        const checked = strip
            .findAll('[role="radio"]')
            .filter((e) => e.attributes('aria-checked') === 'true');
        expect(checked.map((e) => e.text())).toEqual(['Bravo']);
        expect(strip.findAll('[role="radio"]')).toHaveLength(3);
    });

    // Reddened by an entry that emits its label, its index or nothing, or by a strip that
    // emits `pick` instead of `update:modelValue`.
    it('emits the chosen id as update:modelValue, and not pick', async () => {
        const strip = mount(SwitchStrip, { props: { name: 'pos', options, modelValue: 'a' } });

        await entry(strip, 'pos', 'c').trigger('click');

        expect(strip.emitted('update:modelValue')).toEqual([['c']]);
        expect(strip.emitted('pick')).toBeUndefined();
    });

    // Reddened by dropping the radiogroup role, or its name: a one-of-n choice is not a set of
    // independent toggles and must not announce itself as one.
    it('is a named radiogroup, not a group of pressed buttons', () => {
        const strip = mount(SwitchStrip, {
            props: { name: 'pos', label: 'Position', options, modelValue: 'a' },
        });

        const group = strip.get('[role="radiogroup"]');
        expect(group.attributes('aria-label')).toBe('Position');
        expect(strip.findAll('[aria-pressed]')).toHaveLength(0);
    });

    // Reddened by an entry the arrow keys skip, or an End key that does not wrap to the last.
    it('forwards arrow and End keydowns to the segmented control', async () => {
        const strip = mount(SwitchStrip, { props: { name: 'pos', options, modelValue: 'a' } });

        await entry(strip, 'pos', 'a').trigger('keydown', { key: 'ArrowRight' });
        await entry(strip, 'pos', 'a').trigger('keydown', { key: 'End' });
        await entry(strip, 'pos', 'a').trigger('keydown', { key: 'ArrowLeft' });

        expect(strip.emitted('update:modelValue')).toEqual([['b'], ['c'], ['c']]);
    });
});

describe('SwitchStrip, an action strip', () => {
    // Reddened by an action strip that still draws a chosen state (a radio, or `aria-pressed`).
    it('marks none pressed or checked, whatever modelValue says', () => {
        const strip = mount(SwitchStrip, {
            props: { name: 'open', options, modelValue: 'b', action: true },
        });

        expect(strip.findAll('button')).toHaveLength(3);
        expect(strip.findAll('[aria-pressed]')).toHaveLength(0);
        expect(strip.findAll('[aria-checked]')).toHaveLength(0);
        expect(strip.find('[role="radiogroup"]').exists()).toBe(false);
    });

    // Reddened by emitting update:modelValue instead of pick, or by emitting a label.
    it('emits pick with the id of the entry pressed, and not update:modelValue', async () => {
        const strip = mount(SwitchStrip, { props: { name: 'open', options, action: true } });

        await entry(strip, 'open', 'b').trigger('click');
        await entry(strip, 'open', 'b').trigger('click');

        expect(strip.emitted('pick')).toEqual([['b'], ['b']]);
        expect(strip.emitted('update:modelValue')).toBeUndefined();
    });

    // Reddened by a roving tabindex copied over from the radiogroup: an action strip has no
    // chosen entry, so each button has to be a tab stop of its own.
    it('puts every entry in the tab order', () => {
        const strip = mount(SwitchStrip, { props: { name: 'open', options, action: true } });

        for (const button of strip.findAll('button')) {
            expect(button.element.tabIndex).toBe(0);
            expect(button.attributes('disabled')).toBeUndefined();
        }
    });
});

describe('SwitchStrip, ids', () => {
    // Reddened by ids that do not start from `name`, which would let two strips collide.
    it('derives the test ids from name, so two strips on a page cannot collide', () => {
        const page = mount({
            components: { SwitchStrip },
            template: `<div>
                <SwitchStrip name="one" :options="o" model-value="a" />
                <SwitchStrip name="two" :options="o" action />
            </div>`,
            setup: () => ({ o: options }),
        });

        const ids = page.findAll('[data-testid]').map((e) => e.attributes('data-testid'));
        expect(ids).toEqual(['one-a', 'one-b', 'one-c', 'two-a', 'two-b', 'two-c']);
        expect(new Set(ids).size).toBe(ids.length);
    });
});
