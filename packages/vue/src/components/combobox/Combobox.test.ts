import { mount } from '@vue/test-utils';
import { provideUiLabels } from '../../labels';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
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
});
