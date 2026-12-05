import { provideUiLabels } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import BuildStamp from './BuildStamp.vue';

describe('BuildStamp', () => {
    it('shows the version and the commit', () => {
        const wrapper = mount(BuildStamp, { props: { version: '1.4.0', commit: '9c7faf4' } });
        expect(wrapper.text()).toContain('1.4.0');
        expect(wrapper.text()).toContain('9c7faf4');
        expect(wrapper.find('.font-mono').text()).toContain('9c7faf4');
    });

    it('shows the version alone when there is no commit to name', () => {
        const wrapper = mount(BuildStamp, { props: { version: '1.4.0', commit: null } });
        expect(wrapper.text()).toBe('1.4.0');
        expect(wrapper.text()).not.toContain('·');
        expect(wrapper.find('.font-mono').exists()).toBe(false);
    });

    it('shows DEV when there is no build', () => {
        const wrapper = mount(BuildStamp);
        expect(wrapper.text()).toBe('DEV');
        // The share the contrast gate holds, and the ink that goes with it.
        const mark = wrapper.find('span');
        expect(mark.classes()).toContain('bg-warning/10');
        expect(mark.classes()).toContain('text-warning-on-wash');
    });

    it('takes its tooltip from the label contract', () => {
        const Host = defineComponent({
            props: { version: { type: String, default: undefined } },
            setup(props) {
                provideUiLabels({
                    buildStampTitle: 'Ausgabe {version}',
                    buildStampDev: 'Entwicklung',
                });
                return () => h(BuildStamp, { version: props.version, commit: 'abc1234' });
            },
        });
        expect(
            mount(Host, { props: { version: '2.0.0' } })
                .find('p')
                .attributes('title'),
        ).toBe('Ausgabe 2.0.0 · abc1234');
        expect(mount(Host).find('p').attributes('title')).toBe('Entwicklung');
    });

    it('names a role for every colour it draws', () => {
        for (const wrapper of [
            mount(BuildStamp, { props: { version: '1.4.0', commit: '9c7faf4' } }),
            mount(BuildStamp),
        ]) {
            const classes = [wrapper.element, ...wrapper.element.querySelectorAll('*')]
                .map((el) => el.getAttribute('class') ?? '')
                .join(' ');
            for (const forbidden of [
                'bg-white',
                'text-white',
                'text-gray-',
                'dark:text-white/',
                '#',
            ]) {
                expect(classes, forbidden).not.toContain(forbidden);
            }
            // Invariant 3: a role, never a ramp rung. Any colour utility ending in a ramp number
            // (`text-teal-700`, `bg-gray-100/50`, `dark:border-red-500`) is a rung.
            const rungs = classes
                .split(/\s+/)
                .filter((c) =>
                    /^(?:[\w-]+:)*(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|shadow|accent|caret)-[a-z]+-\d{2,3}(?:\/\d+)?$/.test(
                        c,
                    ),
                );
            expect(rungs).toEqual([]);
            expect(classes).toContain('text-muted-foreground');
        }
    });
});
