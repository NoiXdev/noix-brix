import { mount } from '@vue/test-utils';
import { createCommentVNode, defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

// Rendered by the component at the commit before the paragraph gap and the size scale, pinned
// verbatim. The gap fix changes exactly one thing in these bytes: the body's class gains
// `[:where(&>p+p)]:mt-1.5` (see FIXED below). Everything else is the base's markup.
const BASE_CASES: { props: Record<string, unknown>; body?: string[]; actions?: boolean }[] = [
    {
        props: { tone: 'warning', title: 'The air line is off this afternoon' },
        body: [
            'The compressor is being serviced from 14:00 to 16:00.',
            'Inflate tyres with the floor pump at bench 3.',
        ],
    },
    {
        props: { tone: 'info', title: 'Pick-ups move to the side door' },
        body: ['From Monday, collect finished bikes at the side door.'],
        actions: true,
    },
    { props: { tone: 'success', title: 'Saved' } },
    { props: { tone: 'danger', dismissible: true }, body: ['The card reader is offline.'] },
    { props: { tone: 'neutral', titleAs: 'h2', title: 'Notes' }, body: ['One.', 'Two.', 'Three.'] },
    {
        props: { tone: 'info', variant: 'banner', title: 'Closed on Sunday', dismissible: true },
        body: ['Open again on Monday.'],
        actions: true,
    },
    { props: { tone: 'warning', hideIcon: true }, body: ['No glyph here.'] },
];

const BASE_HTML = [
    '<div data-slot="callout" data-tone="warning" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-warning/10 text-warning-on-wash border-warning/40 rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><div data-slot="callout-title" class="block font-bold">The air line is off this afternoon</div><div data-slot="callout-body" class="not-first:mt-0.5"><p>The compressor is being serviced from 14:00 to 16:00.</p><p>Inflate tyres with the floor pump at bench 3.</p></div><!--v-if--></div><!--v-if--></div>',
    '<div data-slot="callout" data-tone="info" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-primary/10 text-primary-on-wash border-primary/40 rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><div data-slot="callout-title" class="block font-bold">Pick-ups move to the side door</div><div data-slot="callout-body" class="not-first:mt-0.5"><p>From Monday, collect finished bikes at the side door.</p></div><div data-slot="callout-actions" class="mt-2.5 flex flex-wrap items-center gap-3"><a href="#map">See the map</a></div></div><!--v-if--></div>',
    '<div data-slot="callout" data-tone="success" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-success/10 text-success-on-wash border-success/40 rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><div data-slot="callout-title" class="block font-bold">Saved</div><!--v-if--><!--v-if--></div><!--v-if--></div>',
    '<div data-slot="callout" data-tone="danger" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-destructive/10 text-destructive-on-wash border-destructive/40 rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><!--v-if--><div data-slot="callout-body" class="not-first:mt-0.5"><p>The card reader is offline.</p></div><!--v-if--></div><button type="button" data-slot="callout-dismiss" aria-label="Dismiss notice" class="-me-[5px] -mt-[3px] grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-current outline-none hover:bg-current/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div>',
    '<div data-slot="callout" data-tone="neutral" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-muted text-foreground border-border rounded-lg px-3.5 py-3"><span data-slot="callout-icon" class="mt-px shrink-0 [&amp;_svg]:size-[18px]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M16 13H8"></path><path d="M16 17H8"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><h2 data-slot="callout-title" class="block font-bold">Notes</h2><div data-slot="callout-body" class="not-first:mt-0.5"><p>One.</p><p>Two.</p><p>Three.</p></div><!--v-if--></div><!--v-if--></div>',
    '<div data-slot="callout" data-tone="info" data-variant="banner" class="flex gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-primary/10 text-primary-on-wash border-primary/40 items-center rounded-none border-x-0 border-t-0 px-4 py-[9px]"><span data-slot="callout-icon" class="shrink-0 [&amp;_svg]:size-[18px] mt-0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></span><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere] flex flex-wrap items-center gap-x-3.5 gap-y-1"><div data-slot="callout-title" class="block font-bold">Closed on Sunday</div><div data-slot="callout-body" class="not-first:mt-0"><p>Open again on Monday.</p></div><div data-slot="callout-actions" class="flex flex-wrap items-center gap-3 mt-0"><a href="#map">See the map</a></div></div><button type="button" data-slot="callout-dismiss" aria-label="Dismiss notice" class="-me-[5px] grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-current outline-none hover:bg-current/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background mt-0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div>',
    '<div data-slot="callout" data-tone="warning" data-variant="inline" class="flex items-start gap-3 border text-[13px] leading-[1.45] [&amp;_a:not([data-slot=button])]:font-semibold [&amp;_a:not([data-slot=button])]:text-current [&amp;_a:not([data-slot=button])]:underline [&amp;_a:not([data-slot=button])]:underline-offset-3 bg-warning/10 text-warning-on-wash border-warning/40 rounded-lg px-3.5 py-3"><!--v-if--><div data-slot="callout-content" class="min-w-0 flex-1 [overflow-wrap:anywhere]"><!--v-if--><div data-slot="callout-body" class="not-first:mt-0.5"><p>No glyph here.</p></div><!--v-if--></div><!--v-if--></div>',
];

/** The base's markup with the one change the paragraph gap makes. */
const FIXED = (html: string) =>
    html
        .replace(
            'class="not-first:mt-0.5"',
            'class="not-first:mt-0.5 [:where(&amp;&gt;p+p)]:mt-1.5"',
        )
        .replace('class="not-first:mt-0"', 'class="[:where(&amp;&gt;p+p)]:mt-1.5 not-first:mt-0"');

describe('Callout as it was', () => {
    // Fails if: a callout that sets no size draws anything but the base's markup and the gap.
    it('renders the base markup, with the paragraph gap on the body', () => {
        BASE_CASES.forEach(({ props, body, actions }, index) => {
            const wrapper = mount(Callout, {
                props: props as never,
                slots: {
                    ...(body ? { default: () => body.map((text) => h('p', text)) } : {}),
                    ...(actions ? { actions: () => h('a', { href: '#map' }, 'See the map') } : {}),
                },
            });
            expect(wrapper.html({ raw: true })).toBe(FIXED(BASE_HTML[index]!));
            wrapper.unmount();
        });
    });

    // Fails if: two paragraphs of a body run together again.
    it('spaces the paragraphs of a body', () => {
        const wrapper = mount(Callout, {
            slots: { default: () => [h('p', 'One.'), h('p', 'Two.')] },
        });
        expect(slot(wrapper, 'callout-body').classes()).toContain('[:where(&>p+p)]:mt-1.5');
    });
});

describe('Callout sizes', () => {
    afterEach(() => vi.restoreAllMocks());
    const sized = (props: Record<string, unknown>, withActions = false) =>
        mount(Callout, {
            props: { title: 'Bench 2 is closed today', ...props },
            slots: {
                default: () => [h('p', 'The truing stand is being recalibrated.'), h('p', 'Two.')],
                ...(withActions ? { actions: () => h('a', { href: '#map' }, 'See the map') } : {}),
            },
        });

    // Fails if: a size does not reach the part that carries it.
    it('draws lg and display', () => {
        const lg = sized({ size: 'lg' });
        expect(lg.classes()).toEqual(
            expect.arrayContaining(['text-[15px]', 'leading-normal', 'px-4.5', 'py-4', 'gap-3.5']),
        );
        expect(lg.classes()).not.toContain('text-[13px]');
        expect(slot(lg, 'callout-icon').classes()).toContain('[&_svg]:size-5');
        expect(slot(lg, 'callout-body').classes()).toContain('[:where(&>p+p)]:mt-2');

        const display = sized({ size: 'display' });
        expect(display.classes()).toEqual(
            expect.arrayContaining([
                'text-[22px]',
                'leading-[1.4]',
                'rounded-[14px]',
                'px-7',
                'py-6',
            ]),
        );
        expect(slot(display, 'callout-title').classes()).toEqual(
            expect.arrayContaining(['font-heading', 'text-[28px]', 'font-bold']),
        );
        expect(slot(display, 'callout-icon').classes()).toContain('[&_svg]:size-8');
        expect(slot(display, 'callout-body').classes()).toContain('[:where(&>p+p)]:mt-3');
        expect(slot(display, 'callout-body').classes()).not.toContain('[:where(&>p+p)]:mt-1.5');
    });

    // Fails if: a wall screen draws controls nobody can press, or says nothing about dropping them.
    it('draws no actions and no dismiss at display, with one warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const display = sized({ size: 'display', dismissible: true }, true);
        expect(slot(display, 'callout-actions').exists()).toBe(false);
        expect(slot(display, 'callout-dismiss').exists()).toBe(false);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`display`');
    });

    // Fails if: a display callout with nothing to drop warns all the same.
    it('warns about nothing at display without actions or dismiss', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        sized({ size: 'display' });
        expect(warn).not.toHaveBeenCalled();
    });

    // Fails if: a banner grows, or takes a size without a word.
    it('draws a banner at md, with one warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const banner = sized({ size: 'lg', variant: 'banner' });
        expect(banner.classes()).toContain('text-[13px]');
        expect(banner.classes()).not.toContain('text-[15px]');
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`banner`');
    });

    // Fails if: md draws anything but the callout without a size.
    it('draws md as the callout without a size', () => {
        expect(sized({ size: 'md' }).html({ raw: true })).toBe(sized({}).html({ raw: true }));
    });
});
