import { mount } from '@vue/test-utils';
import { provideUiLabels } from '../../labels';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import Combobox from './Combobox.vue';

const options = [
    { id: 1, label: 'Ines Kowalski' },
    { id: 2, label: 'Tomas Rivera' },
    { id: 3, label: 'Priya Nair' },
];

const mounted: ReturnType<typeof mount>[] = [];

// Focus and focus-out only behave in a document, so every case that needs them mounts here.
function mountInDocument(props: Record<string, unknown> = {}) {
    const wrapper = mount(Combobox, {
        props: { modelValue: null, options, ...props },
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

describe('Combobox', () => {
    it('emits search on typing (debounced) and selects an option', async () => {
        vi.useFakeTimers();
        const wrapper = mount(Combobox, {
            props: { modelValue: null, options, label: 'Assigned to' },
        });
        await wrapper.get('[data-testid="combobox-input"]').setValue('Ines');
        vi.advanceTimersByTime(300);
        expect(wrapper.emitted('search')!.at(-1)).toEqual(['Ines']);
        await wrapper.get('[data-testid="combobox-option-1"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([1]);
        vi.useRealTimers();
    });

    it('shows the selected label when a value is set', () => {
        const wrapper = mount(Combobox, { props: { modelValue: 2, options } });
        expect((wrapper.get('[role="combobox"]').element as HTMLInputElement).value).toBe(
            'Tomas Rivera',
        );
    });

    it('shows the clear button when a value is set and not disabled', () => {
        const wrapper = mount(Combobox, { props: { modelValue: 2, options } });
        expect(wrapper.find('[aria-label="Clear selection"]').exists()).toBe(true);
    });

    it('does not open the dropdown on focus/click when disabled', async () => {
        const wrapper = mount(Combobox, { props: { modelValue: null, options, disabled: true } });

        const input = wrapper.get('[data-testid="combobox-input"]');
        expect((input.element as HTMLInputElement).disabled).toBe(true);

        await input.trigger('focus');
        await input.trigger('click');
        await input.trigger('keydown', { key: 'ArrowDown' });

        expect(wrapper.find('[data-testid="combobox-option-1"]').exists()).toBe(false);
        expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
    });

    it('does not show the clear button when disabled, even with a value selected', () => {
        const wrapper = mount(Combobox, { props: { modelValue: 2, options, disabled: true } });

        expect((wrapper.get('[role="combobox"]').element as HTMLInputElement).value).toBe(
            'Tomas Rivera',
        );
        expect(wrapper.find('[aria-label="Clear selection"]').exists()).toBe(false);
    });

    describe('with the keyboard', () => {
        it('moves through the options with the keyboard and chooses with Enter', async () => {
            const wrapper = mountInDocument();
            await wrapper.find('[role="combobox"]').trigger('keydown', { key: 'ArrowDown' });
            await wrapper.find('[role="combobox"]').trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([1]);
        });

        it('opens on ArrowDown and puts the highlight on the first option', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');
            expect(input.attributes('aria-expanded')).toBe('false');

            await input.trigger('keydown', { key: 'ArrowDown' });

            expect(input.attributes('aria-expanded')).toBe('true');
            const first = wrapper.get('[data-testid="combobox-option-1"]');
            expect(input.attributes('aria-activedescendant')).toBe(first.attributes('id'));
            expect(first.attributes('data-active')).toBeDefined();
            // The wash behind it is too faint to say where the keyboard is on its own.
            expect(first.classes()).toContain('ring-ring');
            expect(wrapper.get('[data-testid="combobox-option-2"]').classes()).not.toContain(
                'ring-ring',
            );
        });

        it('moves down and up, and stops at either end', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');

            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([3]);

            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'ArrowUp' });
            await input.trigger('keydown', { key: 'ArrowUp' });
            await input.trigger('keydown', { key: 'ArrowUp' });
            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([1]);
        });

        // A scroll under a stationary cursor dispatches mouseenter on the row that slides under it but
        // no mousemove (measured on Chrome 156), so a mouseenter handler would pull the highlight away
        // from the keyboard on every arrow press; the row must listen to mousemove only.
        it('moves the highlight on a mouse move over a row, not on a mouseenter', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');
            await input.trigger('keydown', { key: 'ArrowDown' });
            const first = wrapper.get('[data-testid="combobox-option-1"]');
            const third = wrapper.get('[data-testid="combobox-option-3"]');
            expect(input.attributes('aria-activedescendant')).toBe(first.attributes('id'));

            await third.trigger('mouseenter');
            expect(input.attributes('aria-activedescendant')).toBe(first.attributes('id'));

            await third.trigger('mousemove');
            expect(input.attributes('aria-activedescendant')).toBe(third.attributes('id'));
        });

        it('jumps to the first and last option with Home and End', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');

            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'End' });
            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([3]);

            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'Home' });
            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([1]);
        });

        it('closes after choosing and keeps focus on the input', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');
            (input.element as HTMLInputElement).focus();

            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'Enter' });

            expect(input.attributes('aria-expanded')).toBe('false');
            expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
            expect(document.activeElement).toBe(input.element);
        });

        it('chooses nothing on Enter while no option is highlighted', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');

            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();

            await input.setValue('Pri');
            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('closes on Escape without choosing, and opens again on ArrowDown', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');

            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'Escape' });
            expect(input.attributes('aria-expanded')).toBe('false');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();

            await input.trigger('keydown', { key: 'ArrowDown' });
            expect(input.attributes('aria-expanded')).toBe('true');
        });

        it('closes when focus leaves it, so a Tab does not leave the list hanging open', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');
            await input.trigger('keydown', { key: 'ArrowDown' });
            expect(input.attributes('aria-expanded')).toBe('true');

            await input.trigger('focusout', { relatedTarget: document.body });

            expect(input.attributes('aria-expanded')).toBe('false');
        });

        it('starts the highlight on the chosen option when opened over a value', async () => {
            const wrapper = mountInDocument({ modelValue: 2 });
            const input = wrapper.get('[role="combobox"]');

            await input.trigger('keydown', { key: 'ArrowDown' });

            expect(input.attributes('aria-activedescendant')).toBe(
                wrapper.get('[data-testid="combobox-option-2"]').attributes('id'),
            );
        });

        it('can be reopened and changed while a value is set, without clearing it first', async () => {
            const wrapper = mountInDocument({ modelValue: 1 });
            const input = wrapper.get('[role="combobox"]');

            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'Enter' });

            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([2]);
        });

        it('replaces the chosen label with what is typed, rather than extending it', async () => {
            vi.useFakeTimers();
            const wrapper = mountInDocument({ modelValue: 2 });
            const input = wrapper.get('[role="combobox"]');
            const field = input.element as HTMLInputElement;
            expect(field.value).toBe('Tomas Rivera');

            // Closed over a value, the browser puts the typed letter after the label.
            await input.setValue('Tomas Riveraq');
            vi.advanceTimersByTime(300);

            expect(wrapper.emitted('search')!.at(-1)).toEqual(['q']);
            expect(field.value).toBe('q');
            expect(input.attributes('aria-expanded')).toBe('true');
            vi.useRealTimers();
        });

        it('keeps the highlight on the same entry when new results arrive, and drops it if gone', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'ArrowDown' });
            expect(input.attributes('aria-activedescendant')).toBe(
                wrapper.get('[data-testid="combobox-option-2"]').attributes('id'),
            );

            await wrapper.setProps({ options: [options[2]!, options[1]!] });
            expect(input.attributes('aria-activedescendant')).toBe(
                wrapper.get('[data-testid="combobox-option-2"]').attributes('id'),
            );

            await wrapper.setProps({ options: [options[0]!] });
            expect(input.attributes('aria-activedescendant')).toBeUndefined();
        });

        it('returns focus to the input after the selection is cleared', async () => {
            const wrapper = mountInDocument({ modelValue: 2 });

            await wrapper.get('[aria-label="Clear selection"]').trigger('click');

            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([null]);
            expect(document.activeElement).toBe(wrapper.get('[role="combobox"]').element);
        });
    });

    describe('for a screen reader', () => {
        it('is a combobox over a listbox of options', async () => {
            const wrapper = mountInDocument();
            const input = wrapper.get('[role="combobox"]');
            // The list is `v-if`-gated, so naming it while it is closed is a dangling IDREF.
            expect(input.attributes('aria-controls')).toBeUndefined();

            await input.trigger('keydown', { key: 'ArrowDown' });

            const listbox = wrapper.get('[role="listbox"]');
            expect(input.attributes('aria-controls')).toBe(listbox.attributes('id'));
            expect(input.attributes('aria-autocomplete')).toBe('list');
            expect(listbox.findAll('[role="option"]').map((o) => o.text())).toEqual(
                options.map((o) => o.label),
            );
        });

        it('keeps its scrolling list out of the tab order, so Tab leaves the control', async () => {
            const wrapper = mountInDocument();
            await wrapper.get('[role="combobox"]').trigger('keydown', { key: 'ArrowDown' });

            expect(wrapper.get('[role="listbox"]').attributes('tabindex')).toBe('-1');
        });

        it('marks the chosen option as selected and only that one', async () => {
            const wrapper = mountInDocument({ modelValue: 3 });
            await wrapper.get('[role="combobox"]').trigger('keydown', { key: 'ArrowDown' });

            expect(
                wrapper
                    .findAll('[role="option"]')
                    .filter((o) => o.attributes('aria-selected') === 'true')
                    .map((o) => o.text()),
            ).toEqual(['Priya Nair']);
        });

        it('takes the id and the description a form field hands it', () => {
            const wrapper = mountInDocument({
                id: 'assignee',
                'aria-describedby': 'assignee-error',
            });
            const input = wrapper.get('[role="combobox"]');
            expect(input.attributes('id')).toBe('assignee');
            expect(input.attributes('aria-describedby')).toBe('assignee-error');
        });

        it('keeps an aria-label a consumer passes without a label', () => {
            const wrapper = mountInDocument({ 'aria-label': 'Assigned mechanic' });
            expect(wrapper.get('[role="combobox"]').attributes('aria-label')).toBe(
                'Assigned mechanic',
            );
        });

        it('names itself with its visible label when it has one', () => {
            const wrapper = mountInDocument({ label: 'Assigned to' });
            expect(wrapper.get('[role="combobox"]').attributes('aria-label')).toBe('Assigned to');
        });
    });

    it('draws its own cross on the clear button, and lets a consumer replace it', () => {
        const plain = mount(Combobox, { props: { modelValue: 2, options } });
        expect(plain.find('[aria-label="Clear selection"] svg').exists()).toBe(true);

        const custom = mount(Combobox, {
            props: { modelValue: 2, options },
            slots: { 'clear-icon': '<b data-testid="mine">x</b>' },
        });
        const button = custom.get('[aria-label="Clear selection"]');
        expect(button.find('[data-testid="mine"]').exists()).toBe(true);
        expect(button.find('svg').exists()).toBe(false);
    });

    /** The element the edge is drawn on: the input's own parent, not the outer box. */
    const bordered = (wrapper: ReturnType<typeof mount>): HTMLElement =>
        wrapper.get('[data-testid="combobox-input"]').element.parentElement!;

    it('keeps its focus ring apart from its own edge, and names a role once', () => {
        const wrapper = mount(Combobox, { props: { modelValue: null, options } });
        const html = wrapper.html();
        // Matched as class tokens: `toContain` over `html()` accepts
        // `focus-within:ring-ring/50` as a hit for `focus-within:ring-ring`, and a halved ring
        // is the defect this is meant to rule out — 1.79-3.92 against the page, under the 3:1
        // a non-text indicator needs.
        const classes = [...bordered(wrapper).classList];
        expect(classes).toContain('focus-within:ring-ring');
        expect(classes).toContain('focus-within:ring-2');
        expect(classes).toContain('focus-within:ring-offset-2');
        expect(classes).toContain('focus-within:ring-offset-background');
        expect(classes).toContain('border-muted-foreground');
        expect(html).not.toMatch(/ring-ring\/\d/);
        expect(html).not.toMatch(/-teal/);
        // A `dark:` variant that restates a role is the defect the port rules name: the role
        // already flips with the mode. The one `dark:` here changes an *alpha* and nothing
        // else — the invalid halo, 1.38-1.44 against the page at /20 and 1.95-2.15 at /40 —
        // which is the one case the rules allow, and it is measured.
        expect(html.match(/dark:[\w\-[\]./:]+/g)).toEqual([
            'dark:aria-invalid:ring-destructive/40',
        ]);
    });

    /**
     * The attribute cannot simply be forwarded: it has to be on the `<input>`, where
     * assistive technology reads the state, and on the bordered wrapper, where the edge is
     * drawn. This component routed everything but `class` and `style` to the input, so the
     * edge was on an element the attribute never reached — a field inside a `FormField`
     * printed a red message and went on looking valid.
     */
    it('marks both the input and the bordered wrapper invalid', () => {
        const wrapper = mount(Combobox, {
            props: { modelValue: null, options },
            attrs: { 'aria-invalid': 'true' },
        });

        expect(wrapper.get('[data-testid="combobox-input"]').attributes('aria-invalid')).toBe(
            'true',
        );
        const edge = bordered(wrapper);
        expect(edge.getAttribute('aria-invalid')).toBe('true');
        expect(edge.className).toContain('border-muted-foreground');
        expect(edge.className).toContain('aria-invalid:border-destructive');
    });

    // The recipe's shared disabled fade. This control used to fade to `opacity-60`, its own
    // number, which made it read as a different kind of unavailable from everything beside it.
    it('fades to the shared disabled opacity', () => {
        const wrapper = mount(Combobox, { props: { modelValue: null, options, disabled: true } });
        const classes = [...bordered(wrapper).classList];

        expect(classes).toContain('opacity-50');
        expect(classes.filter((c) => c.startsWith('opacity-'))).toEqual(['opacity-50']);
    });

    it('leaves the wrapper unmarked when the field is valid', () => {
        const wrapper = mount(Combobox, { props: { modelValue: null, options } });

        expect(bordered(wrapper).hasAttribute('aria-invalid')).toBe(false);
    });

    describe('the label contract', () => {
        const germanHost = (props: Record<string, unknown>) =>
            defineComponent({
                setup() {
                    provideUiLabels({
                        clearSelection: 'Auswahl entfernen',
                        loadingResults: 'Lädt…',
                        noMatches: 'Keine Treffer',
                        search: 'Suchen…',
                    });
                    return () => h(Combobox, props as never);
                },
            });

        it('names the clear button, the loading row and the placeholder from the contract', async () => {
            const wrapper = mount(germanHost({ modelValue: 1, options, loading: true }), {
                attachTo: document.body,
            });
            mounted.push(wrapper);
            expect(wrapper.find('[aria-label="Auswahl entfernen"]').exists()).toBe(true);
            await wrapper.get('[data-testid="combobox-input"]').trigger('focus');
            expect(wrapper.text()).toContain('Lädt…');
            const empty = mount(germanHost({ modelValue: null, options }));
            expect(empty.get('[data-testid="combobox-input"]').attributes('placeholder')).toBe(
                'Suchen…',
            );
        });

        it('names the empty row from the contract, which it used to hardcode', async () => {
            const wrapper = mount(germanHost({ modelValue: null, options: [] }), {
                attachTo: document.body,
            });
            mounted.push(wrapper);

            await wrapper.get('[data-testid="combobox-input"]').trigger('focus');

            expect(wrapper.text()).toContain('Keine Treffer');
            expect(wrapper.text()).not.toContain('No matches');
        });

        it('lets emptyText beat the contract, the way SearchSelect does', async () => {
            const wrapper = mount(
                germanHost({ modelValue: null, options: [], emptyText: 'Leer' }),
                {
                    attachTo: document.body,
                },
            );
            mounted.push(wrapper);

            await wrapper.get('[data-testid="combobox-input"]').trigger('focus');

            expect(wrapper.text()).toContain('Leer');
            expect(wrapper.text()).not.toContain('Keine Treffer');
        });

        it('keeps the placeholder prop as an override of the contract', () => {
            const wrapper = mount(Combobox, {
                props: { modelValue: null, options, placeholder: 'Pick a mechanic' },
            });
            expect(wrapper.get('[data-testid="combobox-input"]').attributes('placeholder')).toBe(
                'Pick a mechanic',
            );
        });

        it('says a word everywhere with no labels filled', () => {
            const wrapper = mount(Combobox, { props: { modelValue: 1, options, loading: true } });
            expect(wrapper.get('button[aria-label]').attributes('aria-label')).toBe(
                'Clear selection',
            );
            expect(wrapper.get('[data-testid="combobox-input"]').attributes('placeholder')).toBe(
                'Search…',
            );
        });

        it('draws the empty row in English with no labels filled', async () => {
            const wrapper = mount(Combobox, {
                props: { modelValue: null, options: [] },
                attachTo: document.body,
            });
            mounted.push(wrapper);

            await wrapper.get('[data-testid="combobox-input"]').trigger('focus');

            expect(wrapper.text()).toContain('No matches');
        });
    });

    describe('string ids', () => {
        const people = [
            { id: 'cus_7f3a', label: 'Ines Kowalski' },
            { id: 'cus 9b21', label: 'Tomas Rivera' },
            { id: 'cus_c04d', label: 'Priya Nair' },
        ];

        it("keeps today's output without the new props", async () => {
            const wrapper = mountInDocument({ modelValue: 2 });
            const input = wrapper.get('[data-testid="combobox-input"]');
            expect((input.element as HTMLInputElement).value).toBe('Tomas Rivera');
            await input.trigger('keydown', { key: 'ArrowDown' });
            const rows = wrapper.findAll('[role="option"]');
            expect(rows.map((r) => r.attributes('data-testid'))).toEqual([
                'combobox-option-1',
                'combobox-option-2',
                'combobox-option-3',
            ]);
            expect(rows.map((r) => r.attributes('aria-selected'))).toEqual([
                'false',
                'true',
                'false',
            ]);
            expect(rows[1]!.classes()).toEqual(
                expect.arrayContaining(['font-semibold', 'bg-accent', 'text-accent-foreground']),
            );
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')).toEqual([[3]]);
        });

        it('takes string ids', async () => {
            const wrapper = mountInDocument({ options: people, modelValue: 'cus_7f3a' });
            const input = wrapper.get('[data-testid="combobox-input"]');
            expect((input.element as HTMLInputElement).value).toBe('Ines Kowalski');
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'ArrowDown' });
            const active = input.attributes('aria-activedescendant')!;
            // An IDREF may not hold whitespace, so the row's id is built from its place in the
            // list, never from an id with a space in it; it still names exactly one element.
            expect(active).not.toMatch(/\s/);
            expect(document.getElementById(active)?.textContent?.trim()).toBe('Tomas Rivera');
            expect(wrapper.get('[data-testid="combobox-option-cus 9b21"]').attributes('id')).toBe(
                active,
            );
            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')).toEqual([['cus 9b21']]);
        });

        it("tells 1 and '1' apart", () => {
            const wrapper = mountInDocument({
                options: [
                    { id: 1, label: 'Bench 1' },
                    { id: '1', label: 'Locker 1' },
                ],
                modelValue: '1',
            });
            expect(
                (wrapper.get('[data-testid="combobox-input"]').element as HTMLInputElement).value,
            ).toBe('Locker 1');
        });

        it('types its emit by the ids it is given', () => {
            // Checked by `pnpm typecheck`. To the type checker the component is a generic
            // function, and calling it infers the id type from `options`; the calls never run.
            const typeOnly = (): void => {
                Combobox({
                    modelValue: null,
                    options,
                    'onUpdate:modelValue': (id) => {
                        expectTypeOf(id).toEqualTypeOf<number | null>();
                    },
                });
                Combobox({
                    modelValue: null,
                    options: people,
                    'onUpdate:modelValue': (id) => {
                        expectTypeOf(id).toEqualTypeOf<string | null>();
                    },
                });
            };
            expect(typeof typeOnly).toBe('function');
        });
    });
    describe('the quick-create row', () => {
        const createRow = (wrapper: ReturnType<typeof mount>) =>
            wrapper.find('[data-testid="combobox-create"]');

        async function typed(term: string, props: Record<string, unknown> = {}) {
            const wrapper = mountInDocument({ creatable: true, ...props });
            await wrapper.get('[data-testid="combobox-input"]').setValue(term);
            return wrapper;
        }

        it("offers the trimmed term as the last row, in the label contract's wording", async () => {
            const wrapper = await typed('  Jonas Berg  ');
            const rows = wrapper.findAll('[role="option"]');
            expect(rows).toHaveLength(4);
            expect(rows.at(-1)!.attributes('data-testid')).toBe('combobox-create');
            expect(createRow(wrapper).text()).toContain('Create “Jonas Berg”');
            expect(createRow(wrapper).attributes('aria-selected')).toBe('false');
        });

        it("draws the search select's create row", async () => {
            const wrapper = await typed('Jonas Berg');
            expect(createRow(wrapper).classes()).toEqual(
                expect.arrayContaining(['border-dashed', 'border-primary/35', 'bg-primary/5']),
            );
            expect(createRow(wrapper).classes()).toContain('text-primary-on-wash');
        });

        it('takes the wording from the label contract', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ createOption: 'Add {term}' });
                    return () => h(Combobox, { modelValue: null, options, creatable: true });
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await wrapper.get('[data-testid="combobox-input"]').setValue('Jonas Berg');
            expect(createRow(wrapper).text()).toContain('Add Jonas Berg');
        });

        it('is not offered for a term that names an option, whatever its case and spaces', async () => {
            const wrapper = await typed('  ines KOWALSKI ');
            expect(createRow(wrapper).exists()).toBe(false);
        });

        it('is not offered for a term that names an option without its accents or sharp s', async () => {
            const withUmlaut = [...options, { id: 4, label: 'Jörg Weißmann' }];
            for (const term of ['jorg weissmann', 'JÖRG WEISSMANN']) {
                const wrapper = await typed(term, { options: withUmlaut });
                expect(createRow(wrapper).exists(), term).toBe(false);
            }
            // `oe` is no fold of `ö`, so a near name is still offered.
            const near = await typed('joerg weissmann', { options: withUmlaut });
            expect(createRow(near).exists()).toBe(true);
        });

        it('is not offered for an empty or a blank term', async () => {
            const wrapper = await typed('   ');
            expect(createRow(wrapper).exists()).toBe(false);
        });

        it('is not offered without creatable', async () => {
            const wrapper = await typed('Jonas Berg', { creatable: false });
            expect(createRow(wrapper).exists()).toBe(false);
        });

        it('is not offered while loading', async () => {
            const wrapper = await typed('Jonas Berg', { loading: true });
            expect(createRow(wrapper).exists()).toBe(false);
            expect(wrapper.text()).toContain('Loading');
        });

        it('stands in for the empty line when nothing matches', async () => {
            const wrapper = await typed('Jonas Berg', { options: [] });
            expect(wrapper.text()).not.toContain('No matches');
            expect(wrapper.findAll('[role="option"]')).toHaveLength(1);
            expect(createRow(wrapper).exists()).toBe(true);
        });

        it('is reached by the arrows after the options, and the list clamps there', async () => {
            const wrapper = await typed('Jonas Berg');
            const input = wrapper.get('[data-testid="combobox-input"]');
            for (let i = 0; i < 6; i += 1) {
                await input.trigger('keydown', { key: 'ArrowDown' });
            }
            expect(createRow(wrapper).attributes('data-active')).toBe('');
            expect(input.attributes('aria-activedescendant')).toBe(
                createRow(wrapper).attributes('id'),
            );
            expect(createRow(wrapper).classes()).toEqual(
                expect.arrayContaining(['bg-primary/10', 'ring-2', 'ring-ring']),
            );
            await input.trigger('keydown', { key: 'ArrowUp' });
            expect(wrapper.get('[data-testid="combobox-option-3"]').attributes('data-active')).toBe(
                '',
            );
            await input.trigger('keydown', { key: 'End' });
            expect(createRow(wrapper).attributes('data-active')).toBe('');
        });

        it('goes to the create row on ArrowUp from no highlight', async () => {
            const wrapper = await typed('Jonas Berg');
            await wrapper
                .get('[data-testid="combobox-input"]')
                .trigger('keydown', { key: 'ArrowUp' });
            expect(createRow(wrapper).attributes('data-active')).toBe('');
        });

        it('reports the trimmed term on Enter, and closes without choosing', async () => {
            const wrapper = await typed(' Jonas Berg ');
            const input = wrapper.get('[data-testid="combobox-input"]');
            await input.trigger('keydown', { key: 'End' });
            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('create')).toEqual([['Jonas Berg']]);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
            expect((input.element as HTMLInputElement).value).toBe('');
        });

        it('reports the trimmed term on a click', async () => {
            const wrapper = await typed('Jonas Berg');
            await createRow(wrapper).trigger('mousemove');
            expect(createRow(wrapper).attributes('data-active')).toBe('');
            await createRow(wrapper).trigger('click');
            expect(wrapper.emitted('create')).toEqual([['Jonas Berg']]);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
        });

        it('keeps the highlight on the create row when new results arrive', async () => {
            const wrapper = await typed('Jonas');
            const input = wrapper.get('[data-testid="combobox-input"]');
            await input.trigger('keydown', { key: 'End' });
            await wrapper.setProps({ options: [{ id: 9, label: 'Jonas Bergström' }] });
            expect(createRow(wrapper).attributes('data-active')).toBe('');
            await input.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('create')).toEqual([['Jonas']]);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });
    });

    /*
     * The markup a combobox given no `creatable` draws, recorded from the code before the
     * quick-create row arrived and held byte for byte. Ids are renamed in order of appearance and
     * comments are dropped, because neither is what a reader or a style sees.
     */
    describe('without creatable', () => {
        function normalised(html: string): string {
            let out = html.replace(/<!--[\s\S]*?-->/g, '');
            const ids = [...out.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
            [...new Set(ids)]
                .sort((a, b) => b.length - a.length)
                .forEach((id) => {
                    out = out.replaceAll(id, `ID${ids.indexOf(id)}`);
                });
            return out;
        }

        it('draws the closed field as before', () => {
            const wrapper = mount(Combobox, { props: { modelValue: 2, options } });
            expect(normalised(wrapper.html({ raw: true }))).toMatchInlineSnapshot(
                `"<div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input data-testid="combobox-input" type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="false" placeholder="Search…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed truncate" value="Tomas Rivera"><button data-slot="combobox-clear" type="button" aria-label="Clear selection" class="text-muted-foreground hover:text-foreground"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div></div>"`,
            );
        });

        it('draws an open list for a typed term as before', async () => {
            const wrapper = mount(Combobox, { props: { modelValue: null, options } });
            await wrapper.get('[data-testid="combobox-input"]').setValue('Ines');
            await wrapper.get('[data-testid="combobox-input"]').trigger('keydown', {
                key: 'ArrowDown',
            });
            expect(normalised(wrapper.html({ raw: true }))).toMatchInlineSnapshot(
                `"<div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input data-testid="combobox-input" type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="true" placeholder="Search…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" value="Ines" aria-controls="ID0" aria-activedescendant="ID1"></div><ul id="ID0" role="listbox" tabindex="-1" class="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-lg"><li id="ID1" data-slot="combobox-option" role="option" aria-selected="false" data-testid="combobox-option-1" class="cursor-pointer rounded px-2 py-1.5 text-sm bg-accent text-accent-foreground ring-2 ring-inset ring-ring" data-active="">Ines Kowalski</li><li id="ID2" data-slot="combobox-option" role="option" aria-selected="false" data-testid="combobox-option-2" class="cursor-pointer rounded px-2 py-1.5 text-sm">Tomas Rivera</li><li id="ID3" data-slot="combobox-option" role="option" aria-selected="false" data-testid="combobox-option-3" class="cursor-pointer rounded px-2 py-1.5 text-sm">Priya Nair</li></ul></div>"`,
            );
        });

        it('draws the empty line for a term that matches nothing as before', async () => {
            const wrapper = mount(Combobox, { props: { modelValue: null, options: [] } });
            await wrapper.get('[data-testid="combobox-input"]').setValue('Marta Lindqvist');
            expect(normalised(wrapper.html({ raw: true }))).toMatchInlineSnapshot(
                `"<div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input data-testid="combobox-input" type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="true" placeholder="Search…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" value="Marta Lindqvist" aria-controls="ID0"></div><ul id="ID0" role="listbox" tabindex="-1" class="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-lg"><li class="px-2 py-1.5 text-xs text-muted-foreground">No matches</li></ul></div>"`,
            );
        });
    });
});

describe('Combobox types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, role or autocomplete, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof Combobox>[0]>[] = [
            // @ts-expect-error — the input writes its own `type`
            { type: 'submit' },
            // @ts-expect-error — the input writes its own `role`
            { role: 'textbox' },
            // @ts-expect-error — the input writes its own `autocomplete`
            { autocomplete: 'on' },
        ];
        expect(written).toHaveLength(3);
    });
});

describe('Combobox: a pick, a clear or a create cancels the search on its way', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('reports no search for the old term after a pick inside the window', async () => {
        vi.useFakeTimers();
        const wrapper = mountInDocument();
        await wrapper.get('[role="combobox"]').setValue('Pri');
        await wrapper.get('[data-testid="combobox-option-3"]').trigger('click');
        vi.advanceTimersByTime(300);

        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([3]);
        expect(wrapper.emitted('search')).toBeUndefined();
    });

    it('reports no search for the old term after a clear inside the window', async () => {
        vi.useFakeTimers();
        const wrapper = mountInDocument({ modelValue: 2 });
        await wrapper.get('[role="combobox"]').setValue('Tomas Riveraq');
        await wrapper.get('[data-slot="combobox-clear"]').trigger('click');
        vi.advanceTimersByTime(300);

        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([null]);
        expect(wrapper.emitted('search')).toBeUndefined();
    });

    it('reports no search for the old term after a create inside the window', async () => {
        vi.useFakeTimers();
        const wrapper = mountInDocument({ creatable: true });
        await wrapper.get('[role="combobox"]').setValue('Wheel truing');
        await wrapper.get('[data-testid="combobox-create"]').trigger('click');
        vi.advanceTimersByTime(300);

        expect(wrapper.emitted('create')!.at(-1)).toEqual(['Wheel truing']);
        expect(wrapper.emitted('search')).toBeUndefined();
    });

    it('reports no search after a clear inside the window, also for text emptied to nothing', async () => {
        vi.useFakeTimers();
        const wrapper = mountInDocument({ modelValue: 2 });
        await wrapper.get('[role="combobox"]').setValue('');
        await wrapper.get('[data-slot="combobox-clear"]').trigger('click');
        vi.advanceTimersByTime(300);

        expect(wrapper.emitted('search')).toBeUndefined();
    });

    it('still reports the term a closed list keeps, after Escape', async () => {
        vi.useFakeTimers();
        const wrapper = mountInDocument();
        const input = wrapper.get('[role="combobox"]');
        await input.setValue('Pri');
        await input.trigger('keydown', { key: 'Escape' });
        vi.advanceTimersByTime(300);

        expect(wrapper.emitted('search')).toEqual([['Pri']]);
    });
});

describe('Combobox: clearable', () => {
    it('draws the clear button and no chevron by default', () => {
        const wrapper = mountInDocument({ modelValue: 2 });
        expect(wrapper.find('[data-slot="combobox-clear"]').exists()).toBe(true);
        expect(wrapper.find('[data-slot="combobox-chevron"]').exists()).toBe(false);
    });

    it('with clearable off draws no clear button, no Tab stop for one, and reports no null', async () => {
        const wrapper = mountInDocument({ modelValue: 2, clearable: false });
        expect(wrapper.find('[data-slot="combobox-clear"]').exists()).toBe(false);
        expect(wrapper.findAll('button')).toHaveLength(0);
        expect(wrapper.find('[aria-label="Clear selection"]').exists()).toBe(false);
        await wrapper.get('[role="combobox"]').trigger('keydown', { key: 'ArrowDown' });
        await wrapper.get('[data-testid="combobox-option-1"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[1]]);
    });

    it('with clearable off draws the search select chevron, hidden, with or without a value', async () => {
        const wrapper = mountInDocument({ modelValue: null, clearable: false });
        const chevron = wrapper.get('[data-slot="combobox-chevron"]');
        expect(chevron.attributes('aria-hidden')).toBe('true');
        expect(chevron.classes()).toEqual(['shrink-0', 'text-muted-foreground']);
        expect(chevron.find('svg').exists()).toBe(true);
        await wrapper.setProps({ modelValue: 2 });
        expect(wrapper.find('[data-slot="combobox-chevron"]').exists()).toBe(true);
    });

    it('opens the list on a press on the chevron and keeps the focus in the input', async () => {
        const wrapper = mountInDocument({ modelValue: 2, clearable: false });
        const input = wrapper.get('[role="combobox"]');
        (input.element as HTMLInputElement).focus();
        await input.trigger('keydown', { key: 'Escape' });
        expect(input.attributes('aria-expanded')).toBe('false');

        const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        wrapper.get('[data-slot="combobox-chevron"]').element.dispatchEvent(press);
        await nextTick();
        expect(press.defaultPrevented).toBe(true);
        expect(input.attributes('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(input.element);
    });

    it('shuts the open list on a second press on the chevron, the focus kept', async () => {
        const wrapper = mountInDocument({ modelValue: 2, clearable: false });
        const input = wrapper.get('[role="combobox"]');
        const chevron = wrapper.get('[data-slot="combobox-chevron"]');
        await chevron.trigger('mousedown');
        expect(input.attributes('aria-expanded')).toBe('true');
        await chevron.trigger('mousedown');
        expect(input.attributes('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(input.element);
    });

    it('opens the list from a field that does not hold the focus, and moves the focus there', async () => {
        const wrapper = mountInDocument({ modelValue: null, clearable: false });
        const input = wrapper.get('[role="combobox"]');
        expect(document.activeElement).not.toBe(input.element);
        await wrapper.get('[data-slot="combobox-chevron"]').trigger('mousedown');
        expect(input.attributes('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(input.element);
    });

    it('with clearable off keeps the value when text typed over it is left behind', async () => {
        const wrapper = mountInDocument({ modelValue: 2, clearable: false });
        const input = wrapper.get('[role="combobox"]');
        (input.element as HTMLInputElement).focus();
        await input.setValue('Tomas Riveraxyz');
        await wrapper.get('[data-slot="combobox"]').trigger('focusout', { relatedTarget: null });
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('opens nothing on a press on the chevron while disabled', async () => {
        const wrapper = mountInDocument({ modelValue: 2, clearable: false, disabled: true });
        await wrapper.get('[data-slot="combobox-chevron"]').trigger('mousedown');
        expect(wrapper.get('[role="combobox"]').attributes('aria-expanded')).toBe('false');
    });

    it('takes a glyph of its own for the chevron', () => {
        const wrapper = mount(Combobox, {
            props: { modelValue: null, options, clearable: false },
            slots: { 'chevron-icon': () => h('i', { 'data-testid': 'own-chevron' }) },
        });
        expect(wrapper.find('[data-testid="own-chevron"]').exists()).toBe(true);
        expect(wrapper.find('[data-slot="combobox-chevron"] svg').exists()).toBe(false);
    });
});
