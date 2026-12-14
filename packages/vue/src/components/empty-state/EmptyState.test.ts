import { mount } from '@vue/test-utils';
import { createCommentVNode, defineComponent, h, nextTick, ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { provideUiLabels } from '../../labels';
import { stateToneClasses } from '../badge';
import EmptyState from './EmptyState.vue';

const VARIANTS = ['empty', 'no-results', 'error', 'no-access', 'not-found'] as const;

const part = (wrapper: ReturnType<typeof mount>, name: string) =>
    wrapper.find(`[data-slot="empty-state-${name}"]`);

/** The path data of the glyph, which is what tells one variant's drawing from another. */
const glyph = (wrapper: ReturnType<typeof mount>) =>
    part(wrapper, 'tile')
        .findAll('path, circle, polyline, rect')
        .map((el) => el.attributes('d') ?? el.attributes('points') ?? el.attributes('r') ?? '')
        .join('|');

describe('EmptyState', () => {
    it("draws each variant's glyph, words and tile", () => {
        const words = {
            empty: ['Nothing here yet', 'Entries appear here as soon as they are added.'],
            'no-results': ['Nothing matches', 'Nothing matches the current filters.'],
            error: [
                'This could not be loaded',
                'Something went wrong. Nothing that was open has changed.',
            ],
            'no-access': ['No access', 'Ask whoever manages it to share it.'],
            'not-found': ['Not found', 'It may have been moved or deleted.'],
        } as const;
        const glyphs = new Set<string>();
        for (const variant of VARIANTS) {
            const wrapper = mount(EmptyState, { props: { variant } });
            expect(wrapper.attributes('data-variant')).toBe(variant);
            expect(part(wrapper, 'title').text()).toBe(words[variant][0]);
            expect(part(wrapper, 'description').text()).toBe(words[variant][1]);
            glyphs.add(glyph(wrapper));
            const tile = part(wrapper, 'tile').classes();
            if (variant === 'error') {
                expect(tile).toEqual(expect.arrayContaining(stateToneClasses.danger.split(' ')));
            } else {
                expect(tile).toEqual(expect.arrayContaining(['bg-muted', 'text-muted-foreground']));
            }
        }
        // search is shared by no-results and not-found
        expect(glyphs.size).toBe(4);
        expect(glyph(mount(EmptyState, { props: { variant: 'no-results' } }))).toBe(
            glyph(mount(EmptyState, { props: { variant: 'not-found' } })),
        );
    });

    it('defaults to the empty variant at block size', () => {
        const wrapper = mount(EmptyState);
        expect(wrapper.attributes('data-variant')).toBe('empty');
        expect(wrapper.attributes('data-size')).toBe('block');
        expect(wrapper.attributes('data-slot')).toBe('empty-state');
        expect(wrapper.classes()).toEqual(
            expect.arrayContaining(['grid', 'justify-items-center', 'gap-1.5', 'text-center']),
        );
    });

    it('takes its words from the label contract', () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({
                    emptyStateEmptyTitle: 'Noch nichts vorhanden',
                    emptyStateEmptyText: 'Einträge erscheinen hier.',
                    emptyStateResetFilters: 'Filter zurücksetzen',
                    emptyStateNoResultsTitle: 'Keine Treffer',
                });
                return () => [
                    h(EmptyState, { class: 'a' }),
                    h(EmptyState, { class: 'b', variant: 'no-results', onReset: () => {} }),
                ];
            },
        });
        const wrapper = mount(Host);
        const first = wrapper.find('.a');
        expect(first.find('[data-slot="empty-state-title"]').text()).toBe('Noch nichts vorhanden');
        expect(first.find('[data-slot="empty-state-description"]').text()).toBe(
            'Einträge erscheinen hier.',
        );
        const second = wrapper.find('.b');
        expect(second.find('[data-slot="empty-state-title"]').text()).toBe('Keine Treffer');
        expect(second.find('button').text()).toBe('Filter zurücksetzen');
    });

    it('overrides the title and the description', () => {
        const props = mount(EmptyState, {
            props: { title: 'No jobs yet', description: 'Jobs appear here.' },
        });
        expect(part(props, 'title').text()).toBe('No jobs yet');
        expect(part(props, 'description').text()).toBe('Jobs appear here.');
        const slots = mount(EmptyState, {
            props: { title: 'From the prop' },
            slots: { title: 'From the slot', description: '<i>Rich</i> words' },
        });
        expect(part(slots, 'title').text()).toBe('From the slot');
        expect(part(slots, 'description').html()).toContain('<i>Rich</i>');
    });

    it('falls back to the variant when a slot or a prop holds nothing', () => {
        const wrapper = mount(EmptyState, {
            props: { title: '  ' },
            slots: {
                title: () => createCommentVNode('nothing'),
                description: () => ' ',
                icon: () => createCommentVNode('nothing'),
            },
        });
        expect(part(wrapper, 'title').text()).toBe('Nothing here yet');
        expect(part(wrapper, 'description').text()).toBe(
            'Entries appear here as soon as they are added.',
        );
        expect(part(wrapper, 'tile').find('svg').exists()).toBe(true);
    });

    it('replaces the glyph from the icon slot', () => {
        const wrapper = mount(EmptyState, { slots: { icon: '<i data-testid="mine">!</i>' } });
        expect(part(wrapper, 'tile').find('[data-testid="mine"]').exists()).toBe(true);
        expect(part(wrapper, 'tile').find('svg').exists()).toBe(false);
    });

    it('draws the title as a real heading', () => {
        const block = mount(EmptyState);
        expect(part(block, 'title').element.tagName).toBe('H3');
        const page = mount(EmptyState, { props: { size: 'page' } });
        expect(part(page, 'title').element.tagName).toBe('H1');
        const named = mount(EmptyState, { props: { size: 'page', titleAs: 'h2' } });
        expect(part(named, 'title').element.tagName).toBe('H2');
        expect(part(named, 'title').classes()).toEqual(part(page, 'title').classes());
        const asDiv = mount(EmptyState, { props: { titleAs: 'div' } });
        expect(part(asDiv, 'title').element.tagName).toBe('DIV');
    });

    it('draws reset only for no-results with a handler', async () => {
        const reset = vi.fn();
        const withHandler = mount(EmptyState, {
            props: { variant: 'no-results', onReset: reset },
        });
        const buttons = withHandler.findAll('button');
        expect(buttons).toHaveLength(1);
        expect(buttons[0]!.text()).toBe('Reset filters');
        await buttons[0]!.trigger('click');
        expect(reset).toHaveBeenCalledTimes(1);
        expect(withHandler.emitted('reset')).toHaveLength(1);

        expect(
            mount(EmptyState, { props: { variant: 'no-results' } })
                .find('button')
                .exists(),
        ).toBe(false);
        for (const variant of ['empty', 'error', 'no-access', 'not-found'] as const) {
            expect(
                mount(EmptyState, { props: { variant, onReset: reset } })
                    .find('button')
                    .exists(),
            ).toBe(false);
        }
    });

    it('reads a listener at each render, and Vue does not render for a listener alone', async () => {
        // A declared emit is left out of the props Vue compares, so a handler that arrives or
        // goes shows at the next render, which any other change brings.
        const given = ref(false);
        const words = ref('One');
        const Host = defineComponent({
            render: () =>
                h(EmptyState, {
                    variant: 'no-results',
                    description: words.value,
                    onReset: given.value ? () => {} : undefined,
                }),
        });
        const wrapper = mount(Host);
        expect(wrapper.find('button').exists()).toBe(false);
        given.value = true;
        words.value = 'Two';
        await nextTick();
        expect(wrapper.find('button').exists()).toBe(true);
        given.value = false;
        words.value = 'Three';
        await nextTick();
        expect(wrapper.find('button').exists()).toBe(false);
    });

    it('sees a .once listener as a listener', async () => {
        const reset = vi.fn();
        const retry = vi.fn();
        const Host = defineComponent({
            components: { EmptyState },
            setup: () => ({ reset, retry }),
            template: `<div>
                <EmptyState variant="no-results" @reset.once="reset" />
                <EmptyState variant="error" @retry.once="retry" />
            </div>`,
        });
        const wrapper = mount(Host);
        const buttons = wrapper.findAll('button');
        expect(buttons.map((b) => b.text())).toEqual(['Reset filters', 'Try again']);
        await buttons[0]!.trigger('click');
        await buttons[0]!.trigger('click');
        await buttons[1]!.trigger('click');
        expect(reset).toHaveBeenCalledTimes(1);
        expect(retry).toHaveBeenCalledTimes(1);
    });

    // Slot presence is read on every render, never cached: a slot that arrives or empties after
    // mount changes what is drawn then.
    it('takes a title slot that arrives after mount', async () => {
        const show = ref(false);
        const Host = defineComponent({
            components: { EmptyState },
            setup: () => ({ show }),
            template: '<EmptyState><template v-if="show" #title>Own title</template></EmptyState>',
        });
        const wrapper = mount(Host);
        expect(part(wrapper, 'title').text()).toBe('Nothing here yet');
        show.value = true;
        await nextTick();
        expect(part(wrapper, 'title').text()).toBe('Own title');
        show.value = false;
        await nextTick();
        expect(part(wrapper, 'title').text()).toBe('Nothing here yet');
    });

    it('follows a render-function parent whose description slot empties', async () => {
        const text = ref('Own words');
        const Host = defineComponent({
            setup: () => () => {
                const t = text.value;
                return h(EmptyState, null, { description: () => t });
            },
        });
        const wrapper = mount(Host);
        expect(part(wrapper, 'description').text()).toBe('Own words');
        text.value = '';
        await nextTick();
        expect(part(wrapper, 'description').text()).toBe(
            'Entries appear here as soon as they are added.',
        );
    });

    it('takes an icon slot a wrapper forwards only when it has one', async () => {
        const show = ref(false);
        const Wrapper = defineComponent({
            components: { EmptyState },
            template:
                '<EmptyState><template v-if="$slots.icon" #icon><slot name="icon" /></template></EmptyState>',
        });
        const Host = defineComponent({
            components: { Wrapper },
            setup: () => ({ show }),
            template: '<Wrapper><template v-if="show" #icon><b data-own>!</b></template></Wrapper>',
        });
        const wrapper = mount(Host);
        expect(part(wrapper, 'tile').find('[data-own]').exists()).toBe(false);
        show.value = true;
        await nextTick();
        expect(part(wrapper, 'tile').find('[data-own]').exists()).toBe(true);
    });

    it('draws retry only for error with a handler', async () => {
        const retry = vi.fn();
        const wrapper = mount(EmptyState, { props: { variant: 'error', onRetry: retry } });
        const buttons = wrapper.findAll('button');
        expect(buttons).toHaveLength(1);
        expect(buttons[0]!.text()).toBe('Try again');
        expect(buttons[0]!.find('svg').exists()).toBe(true);
        await buttons[0]!.trigger('click');
        expect(retry).toHaveBeenCalledTimes(1);

        expect(
            mount(EmptyState, { props: { variant: 'error' } })
                .find('button')
                .exists(),
        ).toBe(false);
        for (const variant of ['empty', 'no-results', 'no-access', 'not-found'] as const) {
            expect(
                mount(EmptyState, { props: { variant, onRetry: retry } })
                    .find('button')
                    .exists(),
            ).toBe(false);
        }
    });

    it("places the caller's actions after the built-in one", () => {
        const wrapper = mount(EmptyState, {
            props: { variant: 'error', onRetry: () => {} },
            slots: { actions: '<a href="#back">Back to jobs</a>' },
        });
        const row = part(wrapper, 'actions');
        expect(row.classes()).toEqual(
            expect.arrayContaining(['mt-2.5', 'flex', 'flex-wrap', 'justify-center', 'gap-2']),
        );
        const children = [...row.element.children].map((el) => el.tagName);
        expect(children).toEqual(['BUTTON', 'A']);
    });

    it('draws no actions row when empty', () => {
        expect(part(mount(EmptyState), 'actions').exists()).toBe(false);
        const nothing = mount(EmptyState, {
            slots: { actions: () => [createCommentVNode('v-if'), ' '] },
        });
        expect(part(nothing, 'actions').exists()).toBe(false);
        // a handler for the wrong variant draws nothing either
        expect(part(mount(EmptyState, { props: { onRetry: () => {} } }), 'actions').exists()).toBe(
            false,
        );
    });

    it('uses the page size', () => {
        const wrapper = mount(EmptyState, {
            props: { size: 'page', variant: 'error', onRetry: () => {} },
        });
        expect(wrapper.attributes('data-size')).toBe('page');
        expect(wrapper.classes()).toContain('py-[72px]');
        expect(part(wrapper, 'tile').classes()).toEqual(
            expect.arrayContaining(['size-14', 'rounded-2xl', '[&_svg]:size-[26px]']),
        );
        expect(part(wrapper, 'title').classes()).toContain('text-xl');
        expect(part(wrapper, 'description').classes()).toContain('text-sm');
        const button = wrapper.find('button');
        expect(button.classes()).toContain('bg-primary');
        expect(button.classes()).not.toContain('h-7');

        const block = mount(EmptyState, { props: { variant: 'error', onRetry: () => {} } });
        expect(block.classes()).toContain('py-8');
        expect(part(block, 'tile').classes()).toEqual(
            expect.arrayContaining(['size-11', 'rounded-xl', '[&_svg]:size-5']),
        );
        expect(part(block, 'title').classes()).toContain('text-[15px]');
        expect(block.find('button').classes()).toContain('h-7');
        expect(block.find('button').classes()).not.toContain('bg-primary');
    });

    it('wraps a long title inside the block', () => {
        const wrapper = mount(EmptyState, { props: { title: 'x'.repeat(200) } });
        expect(part(wrapper, 'title').classes()).toContain('[overflow-wrap:anywhere]');
        expect(part(wrapper, 'description').classes()).toEqual(
            expect.arrayContaining(['max-w-[44ch]', '[overflow-wrap:anywhere]']),
        );
    });

    it('has no role and no live region', () => {
        const wrapper = mount(EmptyState, { props: { variant: 'error', onRetry: () => {} } });
        expect(wrapper.attributes('role')).toBeUndefined();
        expect(wrapper.find('[role]').exists()).toBe(false);
        expect(wrapper.find('[aria-live]').exists()).toBe(false);
    });

    it("merges the caller's class and keeps its attributes", () => {
        const wrapper = mount(EmptyState, {
            attrs: { class: 'py-2', 'data-testid': 'mine', role: 'status' },
        });
        expect(wrapper.classes()).toContain('py-2');
        expect(wrapper.classes()).not.toContain('py-8');
        expect(wrapper.attributes('data-testid')).toBe('mine');
        expect(wrapper.attributes('role')).toBe('status');
    });

    describe('hideTitle', () => {
        const HEADINGS = 'h1, h2, h3, h4, h5, h6, [role="heading"]';

        for (const size of ['block', 'page'] as const) {
            it(`draws no title and no heading at ${size} size, whatever asks for one`, () => {
                const wrapper = mount(EmptyState, {
                    props: {
                        size,
                        hideTitle: true,
                        title: 'No bikes on the bench',
                        titleAs: 'h2',
                        description: 'Booked repairs land here.',
                        onReset: () => {},
                    },
                    slots: { title: 'Slot title', actions: '<a href="#">Book a repair</a>' },
                });
                expect(part(wrapper, 'title').exists()).toBe(false);
                expect(wrapper.find(HEADINGS).exists()).toBe(false);
                expect(wrapper.text()).not.toContain('No bikes on the bench');
                expect(wrapper.text()).not.toContain('Slot title');
                expect(part(wrapper, 'tile').exists()).toBe(true);
                expect(part(wrapper, 'description').text()).toBe('Booked repairs land here.');
                expect(part(wrapper, 'actions').find('a').text()).toBe('Book a repair');
            });
        }

        it("draws the built-in button and the variant's description without a title", () => {
            const wrapper = mount(EmptyState, {
                props: { variant: 'error', hideTitle: true, onRetry: () => {} },
            });
            expect(part(wrapper, 'title').exists()).toBe(false);
            expect(part(wrapper, 'description').text()).toBe(
                'Something went wrong. Nothing that was open has changed.',
            );
            expect(part(wrapper, 'actions').find('button').text()).toBe('Try again');
        });

        it("still draws the variant's title for a blank title without hideTitle", () => {
            const wrapper = mount(EmptyState, { props: { title: '' } });
            expect(part(wrapper, 'title').element.tagName).toBe('H3');
            expect(part(wrapper, 'title').text()).toBe('Nothing here yet');
            const off = mount(EmptyState, { props: { title: '', hideTitle: false } });
            expect(part(off, 'title').text()).toBe('Nothing here yet');
        });
    });
});
