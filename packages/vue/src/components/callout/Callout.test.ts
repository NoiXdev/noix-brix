import { mount } from '@vue/test-utils';
import { createCommentVNode, defineComponent, h, nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import { provideUiLabels } from '../../labels';
import { stateToneClasses, stateToneEdgeClasses } from '../badge';
import Callout from './Callout.vue';

const TONES = ['neutral', 'info', 'success', 'warning', 'danger'] as const;

const slot = (wrapper: ReturnType<typeof mount>, name: string) =>
    wrapper.find(`[data-slot="${name}"]`);

/** The path data of the glyph, which is what tells one tone's drawing from another. */
const glyph = (wrapper: ReturnType<typeof mount>) =>
    slot(wrapper, 'callout-icon')
        .findAll('path, circle')
        .map((el) => el.attributes('d') ?? el.attributes('r'))
        .join('|');

describe('Callout', () => {
    it("draws each tone from the badge's maps", () => {
        for (const tone of TONES) {
            const wrapper = mount(Callout, { props: { tone }, slots: { default: 'Body' } });
            const classes = wrapper.classes();
            expect(classes).toEqual(
                expect.arrayContaining([
                    ...stateToneClasses[tone].split(' '),
                    ...stateToneEdgeClasses[tone].split(' '),
                ]),
            );
            expect(wrapper.attributes('data-tone')).toBe(tone);
            expect(wrapper.attributes('data-slot')).toBe('callout');
        }
    });

    it('defaults to info', () => {
        const wrapper = mount(Callout, { slots: { default: 'Body' } });
        expect(wrapper.attributes('data-tone')).toBe('info');
        expect(wrapper.attributes('data-variant')).toBe('inline');
        expect(wrapper.classes()).toContain('text-primary-on-wash');
    });

    it('gives each tone its own glyph', () => {
        const drawn = TONES.map((tone) => glyph(mount(Callout, { props: { tone } })));
        expect(drawn.every(Boolean)).toBe(true);
        expect(new Set(drawn).size).toBe(TONES.length);
    });

    it('replaces the glyph from the icon slot', () => {
        const wrapper = mount(Callout, {
            slots: { icon: '<i data-testid="mine">!</i>' },
        });
        expect(slot(wrapper, 'callout-icon').find('[data-testid="mine"]').exists()).toBe(true);
        expect(slot(wrapper, 'callout-icon').find('svg').exists()).toBe(false);
    });

    it('hides the glyph', () => {
        const wrapper = mount(Callout, { props: { hideIcon: true }, slots: { default: 'Body' } });
        expect(slot(wrapper, 'callout-icon').exists()).toBe(false);
        expect(wrapper.find('svg').exists()).toBe(false);
    });

    it('draws the title as the element titleAs names', () => {
        const heading = mount(Callout, { props: { title: 'Heads up', titleAs: 'h2' } });
        expect(slot(heading, 'callout-title').element.tagName).toBe('H2');
        expect(slot(heading, 'callout-title').text()).toBe('Heads up');
        const plain = mount(Callout, { props: { title: 'Heads up' } });
        expect(slot(plain, 'callout-title').element.tagName).toBe('DIV');
        expect(slot(plain, 'callout-title').classes()).toEqual(
            expect.arrayContaining(['block', 'font-bold']),
        );
    });

    it('lets the title slot win over the title prop', () => {
        const wrapper = mount(Callout, {
            props: { title: 'From the prop' },
            slots: { title: 'From the slot' },
        });
        expect(slot(wrapper, 'callout-title').text()).toBe('From the slot');
    });

    it('draws title, body and actions only when given', () => {
        const bare = mount(Callout);
        expect(slot(bare, 'callout-title').exists()).toBe(false);
        expect(slot(bare, 'callout-body').exists()).toBe(false);
        expect(slot(bare, 'callout-actions').exists()).toBe(false);
        expect(slot(bare, 'callout-dismiss').exists()).toBe(false);

        const full = mount(Callout, {
            props: { title: 'T' },
            slots: { default: 'Body', actions: '<a href="#">Go</a>' },
        });
        expect(slot(full, 'callout-title').exists()).toBe(true);
        expect(slot(full, 'callout-body').text()).toBe('Body');
        expect(slot(full, 'callout-actions').text()).toBe('Go');
    });

    it('draws nothing for a slot that renders nothing', () => {
        const wrapper = mount(Callout, {
            slots: {
                default: () => [createCommentVNode('c'), '   '],
                actions: () => [createCommentVNode('v-if')],
                title: () => ' ',
            },
        });
        for (const name of ['callout-title', 'callout-body', 'callout-actions']) {
            expect(slot(wrapper, name).exists()).toBe(false);
        }
    });

    it('draws nothing for a slot whose only child is a v-if that is false', () => {
        const shown = Number('0') > 1;
        const Host = defineComponent({
            setup: () => () =>
                h(
                    Callout,
                    {},
                    {
                        default: () => (shown ? h('b', 'x') : null),
                        actions: () => [null, undefined],
                    },
                ),
        });
        const wrapper = mount(Host);
        expect(slot(wrapper, 'callout-body').exists()).toBe(false);
        expect(slot(wrapper, 'callout-actions').exists()).toBe(false);
    });

    // Slot presence is read on every render: a part that arrives or empties after mount is drawn
    // or dropped then, whether the parent is a template or a render function.
    it('draws a title slot that arrives after mount', async () => {
        const show = ref(false);
        const Host = defineComponent({
            components: { Callout },
            setup: () => ({ show }),
            template: '<Callout><template v-if="show" #title>Late title</template>Body</Callout>',
        });
        const wrapper = mount(Host);
        expect(slot(wrapper, 'callout-title').exists()).toBe(false);
        show.value = true;
        await nextTick();
        expect(slot(wrapper, 'callout-title').text()).toBe('Late title');
    });

    it('follows a render-function parent whose parts come and go', async () => {
        const text = ref('');
        const on = ref(false);
        const body = ref(true);
        const Host = defineComponent({
            setup: () => () => {
                const t = text.value;
                const b = body.value;
                return h(Callout, null, {
                    title: () => t,
                    default: () => (b ? 'Body' : null),
                    ...(on.value ? { actions: () => h('a', { href: '#' }, 'Open') } : {}),
                });
            },
        });
        const wrapper = mount(Host);
        expect(slot(wrapper, 'callout-title').exists()).toBe(false);
        expect(slot(wrapper, 'callout-actions').exists()).toBe(false);
        text.value = 'Late';
        on.value = true;
        await nextTick();
        expect(slot(wrapper, 'callout-title').text()).toBe('Late');
        expect(slot(wrapper, 'callout-actions').exists()).toBe(true);
        body.value = false;
        await nextTick();
        expect(slot(wrapper, 'callout-body').exists()).toBe(false);
    });

    it('takes a slot a wrapper forwards only when it has one', async () => {
        const show = ref(false);
        const Wrapper = defineComponent({
            components: { Callout },
            template:
                '<Callout><template v-if="$slots.title" #title><slot name="title" /></template>Body</Callout>',
        });
        const Host = defineComponent({
            components: { Wrapper },
            setup: () => ({ show }),
            template: '<Wrapper><template v-if="show" #title>Forwarded</template></Wrapper>',
        });
        const wrapper = mount(Host);
        expect(slot(wrapper, 'callout-title').exists()).toBe(false);
        show.value = true;
        await nextTick();
        expect(slot(wrapper, 'callout-title').text()).toBe('Forwarded');
    });

    it('has no role unless the caller gives one', () => {
        expect(mount(Callout).attributes('role')).toBeUndefined();
        expect(mount(Callout, { attrs: { role: 'alert' } }).attributes('role')).toBe('alert');
    });

    it('draws the dismiss control only when dismissible', () => {
        expect(slot(mount(Callout), 'callout-dismiss').exists()).toBe(false);
        const wrapper = mount(Callout, { props: { dismissible: true } });
        const dismiss = slot(wrapper, 'callout-dismiss');
        expect(dismiss.element.tagName).toBe('BUTTON');
        expect(dismiss.attributes('type')).toBe('button');
    });

    it('names the dismiss control from the label contract', () => {
        const plain = mount(Callout, { props: { dismissible: true } });
        expect(slot(plain, 'callout-dismiss').attributes('aria-label')).toBe('Dismiss notice');

        const Host = defineComponent({
            setup() {
                provideUiLabels({ dismiss: 'Hinweis schließen' });
                return () => h(Callout, { dismissible: true });
            },
        });
        expect(slot(mount(Host), 'callout-dismiss').attributes('aria-label')).toBe(
            'Hinweis schließen',
        );
    });

    it('reports a dismissal and keeps no state', async () => {
        const wrapper = mount(Callout, {
            props: { dismissible: true, title: 'Still here' },
        });
        await slot(wrapper, 'callout-dismiss').trigger('click');
        const events = wrapper.emitted('dismiss')!;
        expect(events).toHaveLength(1);
        expect(events[0]![0]).toBeInstanceOf(MouseEvent);
        expect(slot(wrapper, 'callout-title').exists()).toBe(true);
        expect(wrapper.find('[data-slot="callout"]').exists()).toBe(true);
    });

    it('draws the banner as a strip with one edge', () => {
        const wrapper = mount(Callout, {
            props: { variant: 'banner', dismissible: true, title: 'T' },
            slots: { default: 'Body', actions: 'Go' },
        });
        expect(wrapper.attributes('data-variant')).toBe('banner');
        expect(wrapper.classes()).toEqual(
            expect.arrayContaining(['rounded-none', 'border-x-0', 'border-t-0', 'items-center']),
        );
        expect(wrapper.classes()).not.toContain('rounded-lg');
        expect(slot(wrapper, 'callout-content').classes()).toEqual(
            expect.arrayContaining(['flex', 'flex-wrap', 'items-center']),
        );
        expect(slot(wrapper, 'callout-actions').classes()).toContain('mt-0');
        expect(slot(wrapper, 'callout-icon').classes()).toContain('mt-0');
        expect(slot(wrapper, 'callout-dismiss').classes()).toContain('mt-0');
    });

    it('wraps long content and keeps the dismiss its size', () => {
        const wrapper = mount(Callout, { props: { dismissible: true } });
        expect(slot(wrapper, 'callout-content').classes()).toEqual(
            expect.arrayContaining(['min-w-0', '[overflow-wrap:anywhere]']),
        );
        expect(slot(wrapper, 'callout-dismiss').classes()).toContain('shrink-0');
        expect(slot(wrapper, 'callout-icon').classes()).toContain('shrink-0');
    });

    it("gives a link the callout's ink", () => {
        const classes = mount(Callout).classes();
        expect(classes).toEqual(
            expect.arrayContaining([
                '[&_a:not([data-slot=button])]:text-current',
                '[&_a:not([data-slot=button])]:underline',
                '[&_a:not([data-slot=button])]:font-semibold',
            ]),
        );
        // Nothing restyles what Button draws: every link rule skips its data-slot.
        expect(
            classes
                .filter((c) => c.startsWith('[&_a'))
                .every((c) => c.includes(':not([data-slot=button])')),
        ).toBe(true);
    });

    it('uses the focus recipe on the dismiss control', () => {
        const classes = slot(
            mount(Callout, { props: { dismissible: true } }),
            'callout-dismiss',
        ).classes();
        expect(classes).toEqual(
            expect.arrayContaining([
                'outline-none',
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ]),
        );
    });

    it('takes a class from its consumer', () => {
        const wrapper = mount(Callout, { attrs: { class: 'rounded-xl mb-4' } });
        expect(wrapper.classes()).toEqual(expect.arrayContaining(['rounded-xl', 'mb-4']));
        expect(wrapper.classes()).not.toContain('rounded-lg');
    });
});
