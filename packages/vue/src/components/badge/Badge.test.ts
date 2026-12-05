import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import Badge from './Badge.vue';
import { toneClasses, type Tone } from './index';

describe('Badge', () => {
    it('renders its label', () => {
        const wrapper = mount(Badge, { slots: { default: 'Open' } });
        expect(wrapper.text()).toContain('Open');
    });

    it('applies the tone class', () => {
        const wrapper = mount(Badge, { props: { tone: 'orange' }, slots: { default: 'Urgent' } });
        expect(wrapper.attributes('data-tone')).toBe('orange');
    });

    // A chip that carries its own size takes `toneClasses` straight, without the badge's
    // shape. If the two ever stop agreeing, a chip and a badge of the same tone would be
    // different colours — so they are built from one map, and this proves it.
    it('renders each tone from the shared toneClasses map', () => {
        for (const [tone, classes] of Object.entries(toneClasses)) {
            const wrapper = mount(Badge, {
                props: { tone: tone as Tone },
                slots: { default: 'x' },
            });
            for (const cls of classes.split(' ')) {
                expect(wrapper.classes()).toContain(cls);
            }
        }
    });

    // The test above reads the same map the component does, so it cannot see a wrong
    // colour — only a `badgeVariants` that stopped being built from the map. The two
    // tones that follow the theme rather than a fixed palette are therefore pinned by
    // name here: these are the utilities the token wiring emits, and a tone spelled any
    // other way would render unthemed in some palette while every other test stayed
    // green.
    //
    // `teal` names the primary pair on purpose. The wash and its text are the one pair
    // `contract.json` gates, so this tone cannot fall below AA in any theme without
    // `pnpm theme:check` failing; on the raw brand rung it measured 2.93 in one of the
    // three shipped themes. `dark:text-primary-on-wash` repeats the base class because
    // the role is already mode-aware — it is kept so every tone in the map has the same
    // shape, not because anything changes.
    it('draws its teal tone from the gated primary pair and its orange tone from the ramp', () => {
        expect(toneClasses.teal).toBe(
            'bg-primary/10 text-primary-on-wash dark:bg-primary/15 dark:text-primary-on-wash',
        );
        expect(toneClasses.orange).toBe(
            'bg-brand-alt/10 text-brand-alt-dark dark:bg-brand-alt/15 dark:text-brand-alt-light',
        );
    });

    it('defaults to the neutral tone', () => {
        const wrapper = mount(Badge, { slots: { default: 'x' } });
        expect(wrapper.attributes('data-tone')).toBe('neutral');
    });
});
