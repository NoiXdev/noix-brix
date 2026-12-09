import { provideUiLabels } from '../../labels';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { StatusDot } from '../status-dot';
import BuildStamp from './BuildStamp.vue';
import BuildStampLine from './BuildStampLine.vue';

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

describe('BuildStamp with status items', () => {
    // Taken from the component before the status slot existed, and pinned verbatim.
    const TODAY = [
        '<p data-slot="build-stamp" title="Build 1.4.0 · 9c7faf4" class="text-muted-foreground px-2.5 py-1.5 text-[10px]">1.4.0<span class="font-mono"> · 9c7faf4</span></p>',
        '<p data-slot="build-stamp" title="Build 1.4.0" class="text-muted-foreground px-2.5 py-1.5 text-[10px]">1.4.0<!--v-if--></p>',
        '<p data-slot="build-stamp" title="Development build, not a release" class="text-muted-foreground px-2.5 py-1.5 text-[10px]"><span class="bg-warning/10 text-warning-on-wash rounded px-1.5 py-0.5 font-bold tracking-wider">DEV</span></p>',
    ];

    it("renders today's markup without a status", () => {
        const cases = [
            { version: '1.4.0', commit: '9c7faf4' },
            { version: '1.4.0', commit: null },
            {},
        ];
        cases.forEach((props, index) =>
            expect(mount(BuildStamp, { props: props as never }).html({ raw: true })).toBe(
                TODAY[index],
            ),
        );
    });

    it("renders today's markup with a consumer class and attribute", () => {
        const wrapper = mount(BuildStamp, {
            props: { version: '1.4.0', commit: '9c7faf4' },
            attrs: { class: 'mt-auto', 'data-test': 'stamp' },
        });
        expect(wrapper.html({ raw: true })).toBe(
            '<p data-slot="build-stamp" title="Build 1.4.0 · 9c7faf4" class="text-muted-foreground px-2.5 py-1.5 text-[10px] mt-auto" data-test="stamp">1.4.0<span class="font-mono"> · 9c7faf4</span></p>',
        );
    });

    it('draws a status slot that appears, changes and goes after mount', async () => {
        const known = ref(false);
        const word = ref('Server');
        const Host = defineComponent({
            components: { BuildStamp, StatusDot },
            setup: () => ({ known, word }),
            template: `<BuildStamp version="1.4.0" commit="9c7faf4"
                ><template v-if="known" #status
                    ><StatusDot :label="word" tone="success" size="sm" /></template
            ></BuildStamp>`,
        });
        const wrapper = mount(Host);
        expect(wrapper.html({ raw: true })).toBe(TODAY[0]);
        known.value = true;
        await nextTick();
        expect(wrapper.find('[data-slot="build-stamp-status"]').exists()).toBe(true);
        expect(wrapper.get('[data-slot="status-dot-label"]').text()).toBe('Server');
        word.value = 'Live updates';
        await nextTick();
        expect(wrapper.get('[data-slot="status-dot-label"]').text()).toBe('Live updates');
        known.value = false;
        await nextTick();
        expect(wrapper.html({ raw: true })).toBe(TODAY[0]);
    });

    it('counts an empty slot as absent', () => {
        const wrapper = mount(BuildStamp, {
            props: { version: '1.4.0', commit: '9c7faf4' },
            slots: { status: () => [] },
        });
        expect(wrapper.html({ raw: true })).toBe(TODAY[0]);
    });

    it('draws the status items as one group after the build', () => {
        const wrapper = mount(BuildStamp, {
            props: { version: '1.4.0', commit: '9c7faf4' },
            slots: {
                status: () => [
                    h(StatusDot, { label: 'Server', tone: 'success', size: 'sm' }),
                    h(StatusDot, { label: 'Live updates', tone: 'danger', size: 'sm' }),
                ],
            },
        });
        const root = wrapper.get('[data-slot="build-stamp"]');
        expect(root.classes()).toEqual(
            expect.arrayContaining(['flex', 'flex-wrap', 'items-baseline']),
        );
        const parts = [...root.element.children].map((el) => el.getAttribute('data-slot'));
        expect(parts).toEqual(['build-stamp-build', 'build-stamp-status']);
        expect(wrapper.get('[data-slot="build-stamp-build"]').text()).toBe('1.4.0 · 9c7faf4');
        expect(
            wrapper.get('[data-slot="build-stamp-status"]').findAll('[data-slot="status-dot"]'),
        ).toHaveLength(2);
    });

    it('keeps the DEV mark with a status', () => {
        const wrapper = mount(BuildStamp, {
            slots: { status: () => h(StatusDot, { label: 'Server', tone: 'success' }) },
        });
        const build = wrapper.get('[data-slot="build-stamp-build"]');
        expect(build.text()).toBe('DEV');
        expect(build.get('span').classes()).toContain('bg-warning/10');
    });

    it('keeps the title', () => {
        const wrapper = mount(BuildStamp, {
            props: { version: '1.4.0', commit: '9c7faf4' },
            slots: { status: () => h(StatusDot, { label: 'Server', tone: 'success' }) },
        });
        expect(wrapper.get('p').attributes('title')).toBe('Build 1.4.0 · 9c7faf4');
    });
});

describe('BuildStampLine', () => {
    // The line has two roots, so it is mounted inside an element of its own.
    const line = (props: Record<string, unknown>) =>
        mount(defineComponent({ setup: () => () => h('p', h(BuildStampLine, props)) }));

    it('draws the version and the commit, or the DEV mark', () => {
        expect(line({ version: '1.4.0', commit: '9c7faf4' }).text()).toBe('1.4.0 · 9c7faf4');
        expect(line({}).text()).toBe('DEV');
    });
});
