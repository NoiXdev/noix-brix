import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { Dialog } from '../dialog';
import FormField from '../form-field/FormField.vue';
import MultiSelect from './MultiSelect.vue';
import type { MultiSelectOption } from './types';

const mechanics: MultiSelectOption[] = [
    { value: 'mara', label: 'Mara Linden', group: 'Bench', description: 'Wheels and brakes' },
    { value: 'tomas', label: 'Tomás Oyelaran', group: 'Bench', avatar: { initials: 'TO' } },
    { value: 'pavel', label: 'Pavel Idris', group: 'Bench' },
    { value: 'hannah', label: 'Hannah Voss', group: 'Front desk' },
    {
        value: 'jonas',
        label: 'Jonas Brandt',
        group: 'Front desk',
        disabled: true,
        description: 'On holiday until 6 January',
    },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
});

const wait = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Mounts the field with its own model, so every change is drawn, and records each one. */
function render(props: Record<string, unknown> = {}) {
    const changes: string[][] = [];
    const model = ref<string[]>((props.modelValue as string[]) ?? []);
    const Host = defineComponent({
        setup() {
            return () =>
                h(MultiSelect, {
                    options: mechanics,
                    ...props,
                    modelValue: model.value,
                    'onUpdate:modelValue': (next: string[]) => {
                        changes.push(next);
                        model.value = next;
                    },
                });
        },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    const input = () => wrapper.get('[data-slot="multi-select-input"]');
    return { wrapper, changes, model, input };
}

const option = (wrapper: VueWrapper, name: string) =>
    wrapper.findAll('[role="option"]').find((row) => row.text().startsWith(name))!;
const removeButtons = () =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remove "]'));

async function pick(wrapper: VueWrapper, name: string) {
    await wrapper.get('[data-slot="multi-select-input"]').trigger('click');
    await option(wrapper, name).trigger('click');
}

describe('MultiSelect', () => {
    it('keeps the order of choosing', async () => {
        const { wrapper, changes } = render();
        await pick(wrapper, 'Pavel Idris');
        await pick(wrapper, 'Mara Linden');
        expect(changes.at(-1)).toEqual(['pavel', 'mara']);
        expect(wrapper.findAll('[data-slot="chip-label"]').map((c) => c.text())).toEqual([
            'Pavel Idris',
            'Mara Linden',
        ]);
    });

    it('unticks a chosen row where it stands', async () => {
        const { wrapper, changes } = render({ modelValue: ['mara', 'pavel', 'hannah'] });
        await pick(wrapper, 'Pavel Idris');
        expect(changes.at(-1)).toEqual(['mara', 'hannah']);
    });

    it('stays open and ticks on Enter', async () => {
        const { wrapper, input } = render();
        await input().trigger('keydown', { key: 'ArrowDown' });
        await input().trigger('keydown', { key: 'ArrowDown' });
        await input().trigger('keydown', { key: 'Enter' });
        expect(wrapper.find('[role="listbox"]').exists()).toBe(true);
        expect(option(wrapper, 'Tomás Oyelaran').attributes('aria-selected')).toBe('true');
        expect(option(wrapper, 'Tomás Oyelaran').find('svg').exists()).toBe(true);
    });

    it('is the combobox, opening and moving with the arrows, clamped at the ends', async () => {
        const { wrapper, input } = render();
        expect(input().attributes('role')).toBe('combobox');
        expect(input().attributes('aria-expanded')).toBe('false');
        expect(input().attributes('aria-controls')).toBeUndefined();
        await input().trigger('keydown', { key: 'ArrowUp' });
        const list = wrapper.get('[role="listbox"]');
        expect(list.attributes('aria-multiselectable')).toBe('true');
        expect(input().attributes('aria-controls')).toBe(list.attributes('id'));
        // ArrowUp from nothing enters at the last row that can be ticked (the disabled one is skipped).
        const active = () => document.getElementById(input().attributes('aria-activedescendant')!);
        expect(active()?.textContent).toContain('Hannah Voss');
        await input().trigger('keydown', { key: 'ArrowDown' });
        expect(active()?.textContent).toContain('Hannah Voss');
        await input().trigger('keydown', { key: 'Home' });
        expect(active()?.textContent).toContain('Mara Linden');
        await input().trigger('keydown', { key: 'ArrowUp' });
        expect(active()?.textContent).toContain('Mara Linden');
        await input().trigger('keydown', { key: 'End' });
        expect(active()?.textContent).toContain('Hannah Voss');
    });

    it('closes on Escape and leaves a closed Escape alone', async () => {
        const { wrapper, input } = render();
        await input().trigger('click');
        const open = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        input().element.dispatchEvent(open);
        await nextTick();
        expect(open.defaultPrevented).toBe(true);
        expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
        const closed = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        input().element.dispatchEvent(closed);
        expect(closed.defaultPrevented).toBe(false);
    });

    it('filters on the typed term and opens as it is typed', async () => {
        const { wrapper, input } = render();
        await input().setValue('brakes');
        expect(
            wrapper.findAll('[role="option"]').map((row) => row.attributes('aria-label')),
        ).toEqual(['Mara Linden']);
    });

    it("filters on typed digits as text under a consumer's type, which it writes over", async () => {
        const { wrapper, input } = render({
            type: 'number',
            options: [
                { value: 'cassette', label: '12-speed cassette' },
                { value: 'chain', label: 'Chain' },
            ],
        });
        expect(input().attributes('type')).toBe('text');
        await input().setValue('12');
        const rows = wrapper.findAll('[role="option"]');
        expect(rows).toHaveLength(1);
        expect(rows[0]!.text()).toContain('12-speed cassette');
    });

    it('keeps chips removable at the limit', async () => {
        const { wrapper, input } = render({ modelValue: ['mara', 'pavel', 'hannah'], max: 3 });
        expect(input().attributes('readonly')).toBeDefined();
        expect(input().attributes('placeholder')).toBe('Limit reached');
        expect(removeButtons()).toHaveLength(3);
        const reason = wrapper.get('[data-slot="multi-select-reason"]');
        expect(reason.text()).toBe('Up to 3. Remove one to choose another.');
        expect(input().attributes('aria-describedby')).toContain(reason.attributes('id'));
        await input().trigger('click');
        expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
    });

    it('shuts the picker and says why when the limit is reached', async () => {
        const { wrapper } = render({ modelValue: ['mara'], max: 2 });
        await pick(wrapper, 'Pavel Idris');
        await wait();
        expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
        expect(wrapper.get('[role="status"]').text()).toBe(
            'Pavel Idris added. 2 chosen. Up to 2. Remove one to choose another.',
        );
    });

    it('takes the caller reason in place of the limit', () => {
        const { wrapper, input } = render({
            modelValue: ['mara'],
            pickerDisabled: true,
            pickerDisabledReason: 'Assign mechanics once the job is booked.',
        });
        expect(wrapper.get('[data-slot="multi-select-reason"]').text()).toBe(
            'Assign mechanics once the job is booked.',
        );
        expect(input().attributes('readonly')).toBeDefined();
        expect(removeButtons()).toHaveLength(1);
    });

    it('hands focus to the next chip, and to the input after the last chip', async () => {
        const { wrapper, input } = render({ modelValue: ['mara', 'pavel'] });
        removeButtons()[0]!.focus();
        await wrapper.get('button[aria-label="Remove Mara Linden"]').trigger('click');
        await wait();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Pavel Idris');
        await wrapper.get('button[aria-label="Remove Pavel Idris"]').trigger('click');
        await wait();
        expect(document.activeElement).toBe(input().element);
    });

    it('removes a chip on Delete and Backspace on its button', async () => {
        const { wrapper, changes } = render({ modelValue: ['mara', 'pavel'] });
        await wrapper.get('button[aria-label="Remove Pavel Idris"]').trigger('keydown', {
            key: 'Delete',
        });
        expect(changes.at(-1)).toEqual(['mara']);
        await wrapper.get('button[aria-label="Remove Mara Linden"]').trigger('keydown', {
            key: 'Backspace',
        });
        expect(changes.at(-1)).toEqual([]);
    });

    it('removes the last chip on Backspace in an empty query', async () => {
        const { input, changes } = render({ modelValue: ['mara', 'pavel'] });
        await input().trigger('keydown', { key: 'Backspace' });
        expect(changes.at(-1)).toEqual(['mara']);
    });

    it('leaves the chips alone on Backspace while a query is typed', async () => {
        const { input, changes } = render({ modelValue: ['mara'] });
        await input().setValue('pa');
        await input().trigger('keydown', { key: 'Backspace' });
        expect(changes).toEqual([]);
    });

    it('moves to the last remove button on ArrowLeft, and across the chips with the arrows', async () => {
        const { input } = render({ modelValue: ['mara', 'pavel'] });
        (input().element as HTMLInputElement).focus();
        await input().trigger('keydown', { key: 'ArrowLeft' });
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Pavel Idris');
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
        );
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Mara Linden');
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
        );
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Mara Linden');
        for (let step = 0; step < 2; step++) {
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'ArrowRight',
                    bubbles: true,
                    cancelable: true,
                }),
            );
        }
        expect(document.activeElement).toBe(input().element);
    });

    it('keeps a value the options do not hold', () => {
        const { wrapper } = render({
            modelValue: ['mara', 'gone'],
            missingLabel: (id: string) => `${id} (no longer on the team)`,
        });
        const chip = wrapper.findAll('[data-slot="chip"]')[1]!;
        expect(chip.text()).toContain('gone (no longer on the team)');
        expect(chip.classes()).toContain('italic');
        const bare = render({ modelValue: ['gone'] });
        expect(bare.wrapper.get('[data-slot="chip"]').text()).toContain('gone');
    });

    describe('selectedOptions', () => {
        const known = [
            { value: 'ines', label: 'Ines Varga', avatar: { initials: 'IV' } },
            { value: 'mara', label: 'An older name' },
        ];

        it('draws a chosen value found there as an ordinary chip, and lists none of them', async () => {
            const { wrapper } = render({
                modelValue: ['ines', 'gone'],
                selectedOptions: known,
                missingLabel: (id: string) => `${id} (missing)`,
                serverFilter: true,
            });
            const [held, missing] = wrapper.findAll('[data-slot="chip"]');
            expect(held!.get('[data-slot="chip-label"]').text()).toBe('Ines Varga');
            expect(held!.classes()).not.toContain('italic');
            expect(held!.text()).toContain('IV');
            expect(missing!.text()).toContain('gone (missing)');
            expect(missing!.classes()).toContain('italic');
            await wrapper.get('input').trigger('keydown', { key: 'ArrowDown' });
            const listed = wrapper.findAll('[role="option"]').map((o) => o.text());
            expect(listed.length).toBeGreaterThan(0);
            expect(listed.join()).not.toContain('Ines Varga');
        });

        it('lets options win where both hold the value', () => {
            const { wrapper } = render({ modelValue: ['mara'], selectedOptions: known });
            expect(wrapper.get('[data-slot="chip-label"]').text()).toBe('Mara Linden');
        });

        it('announces a removal by the label it holds', async () => {
            const { wrapper } = render({ modelValue: ['ines'], selectedOptions: known });
            await wrapper.get('li button').trigger('click');
            await nextTick();
            await nextTick();
            expect(wrapper.get('[role="status"]').text()).toContain('Ines Varga');
        });
    });

    it('folds past maxVisible', async () => {
        const { wrapper } = render({
            modelValue: ['mara', 'tomas', 'pavel', 'hannah'],
            maxVisible: 2,
        });
        expect(wrapper.findAll('[data-slot="chip-label"]').map((c) => c.text())).toEqual([
            'Mara Linden',
            'Tomás Oyelaran',
            '+2 more',
        ]);
        const toggle = wrapper.get('button[aria-label="Show 2 more chosen"]');
        expect(toggle.attributes('aria-pressed')).toBe('false');
        await toggle.trigger('click');
        expect(wrapper.findAll('li [data-slot="chip-label"]')).toHaveLength(4);
        const fewer = wrapper.get('button[aria-label="Show fewer"]');
        expect(fewer.attributes('aria-pressed')).toBe('true');
    });

    it('disables everything when disabled', async () => {
        const { wrapper, input } = render({ modelValue: ['mara'], disabled: true });
        expect(removeButtons()).toHaveLength(0);
        expect(input().attributes('disabled')).toBeDefined();
        expect(wrapper.get('[data-slot="multi-select-box"]').classes()).toContain('opacity-50');
        await wrapper.get('[data-slot="multi-select-box"]').trigger('click');
        expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
    });

    it('reads only', async () => {
        const { wrapper, input, changes } = render({
            modelValue: ['mara', 'pavel'],
            readonly: true,
        });
        expect(removeButtons()).toHaveLength(0);
        expect(wrapper.get('[data-slot="multi-select-box"]').classes()).toContain('border-dashed');
        expect(wrapper.get('[data-slot="multi-select-box"]').classes()).not.toContain('opacity-50');
        expect(input().attributes('readonly')).toBeDefined();
        expect(input().attributes('disabled')).toBeUndefined();
        await input().trigger('click');
        await input().trigger('keydown', { key: 'ArrowDown' });
        expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
        await input().trigger('keydown', { key: 'Backspace' });
        expect(changes).toEqual([]);
        expect(wrapper.find('[data-slot="multi-select-reason"]').exists()).toBe(false);
    });

    it('names the chip list', () => {
        const { wrapper } = render({ modelValue: ['mara', 'pavel', 'hannah'] });
        const list = wrapper.get('[data-slot="multi-select-chips"]');
        const name = document.getElementById(list.attributes('aria-labelledby')!);
        expect(name?.textContent).toBe('Chosen: 3');
        const named = render({ modelValue: ['mara'], listLabel: 'Chosen mechanics' });
        const second = named.wrapper.get('[data-slot="multi-select-chips"]');
        // Two applications on one page draw the same ids, so the name is read inside the second.
        expect(named.wrapper.get(`[id="${second.attributes('aria-labelledby')}"]`).text()).toBe(
            'Chosen mechanics: 1',
        );
    });

    it('announces added and removed', async () => {
        const { wrapper } = render({ modelValue: ['mara'] });
        await pick(wrapper, 'Hannah Voss');
        await wait();
        expect(wrapper.get('[role="status"]').text()).toBe('Hannah Voss added. 2 chosen.');
        await wrapper.get('button[aria-label="Remove Mara Linden"]').trigger('click');
        await wait();
        expect(wrapper.get('[role="status"]').text()).toBe('Mara Linden removed. 1 chosen.');
    });

    it('binds a form field attrs', () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        FormField,
                        { label: 'Mechanics', error: 'Choose at least one.', required: true },
                        {
                            default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                                h(MultiSelect, {
                                    ...attrs,
                                    modelValue: [],
                                    options: mechanics,
                                    class: 'w-64',
                                }),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        const input = wrapper.get('[data-slot="multi-select-input"]');
        const label = wrapper.get('[data-slot="label"]');
        expect(input.attributes('aria-labelledby')).toBe(label.attributes('id'));
        expect(input.attributes('id')).toBeTruthy();
        expect(input.attributes('aria-invalid')).toBe('true');
        expect(input.attributes('aria-required')).toBe('true');
        expect(input.attributes('aria-describedby')).toBeTruthy();
        expect(wrapper.get('[data-slot="multi-select-box"]').attributes('aria-invalid')).toBe(
            'true',
        );
        expect(wrapper.get('[data-slot="multi-select"]').classes()).toContain('w-64');
    });

    it('fades a disabled row but not its description', async () => {
        const { wrapper } = render();
        await wrapper.get('[data-slot="multi-select-input"]').trigger('click');
        const row = option(wrapper, 'Jonas Brandt');
        expect(row.attributes('aria-disabled')).toBe('true');
        expect(row.classes()).not.toContain('opacity-50');
        expect(row.get('[data-slot="multi-select-box-tick"]').classes()).toContain('opacity-50');
        const description = document.getElementById(row.attributes('aria-describedby')!)!;
        expect(description.textContent).toBe('On holiday until 6 January');
        expect(description.className).not.toContain('opacity-50');
        await row.trigger('click');
        expect(row.attributes('aria-selected')).toBe('false');
    });

    it('draws an avatar in the chip', () => {
        const { wrapper } = render({ modelValue: ['tomas'] });
        const avatar = wrapper.get('[data-slot="chip"] [data-slot="record-avatar"]');
        expect(avatar.text()).toBe('TO');
        expect(avatar.classes()).toContain('size-[18px]');
    });

    it('groups the rows under their headings', async () => {
        const { wrapper } = render();
        await wrapper.get('[data-slot="multi-select-input"]').trigger('click');
        const groups = wrapper.findAll('[role="group"]');
        expect(
            groups.map((g) =>
                document.getElementById(g.attributes('aria-labelledby')!)?.textContent?.trim(),
            ),
        ).toEqual(['Bench', 'Front desk']);
    });

    it('emits search debounced with serverFilter', async () => {
        vi.useFakeTimers();
        try {
            const { wrapper, input } = render({ serverFilter: true });
            const field = wrapper.findComponent(MultiSelect);
            await input().setValue('ma');
            await input().setValue('mar');
            expect(field.emitted('search')).toBeUndefined();
            vi.advanceTimersByTime(260);
            expect(field.emitted('search')).toEqual([['mar']]);
        } finally {
            vi.useRealTimers();
        }
    });

    it('offers the create row', async () => {
        const { wrapper, input } = render({ creatable: true });
        await input().setValue('Ilse Okafor');
        const create = wrapper.findAll('[role="option"]').at(-1)!;
        expect(create.text()).toContain('Create “Ilse Okafor”');
        await input().trigger('keydown', { key: 'ArrowDown' });
        await input().trigger('keydown', { key: 'Enter' });
        expect(wrapper.findComponent(MultiSelect).emitted('create')).toEqual([['Ilse Okafor']]);
    });

    it('reports no search for the old term after a create inside the window', async () => {
        vi.useFakeTimers();
        try {
            const { wrapper, input } = render({ creatable: true, serverFilter: true });
            const field = wrapper.findComponent(MultiSelect);
            await input().setValue('Ilse Okafor');
            // The list is the caller's under `serverFilter`, so the create row is the last one.
            await input().trigger('keydown', { key: 'ArrowUp' });
            await input().trigger('keydown', { key: 'Enter' });
            vi.advanceTimersByTime(260);
            expect(field.emitted('create')).toEqual([['Ilse Okafor']]);
            expect(field.emitted('search')).toBeUndefined();
        } finally {
            vi.useRealTimers();
        }
    });

    it('still reports the term a pick keeps, since a pick leaves the term in place', async () => {
        vi.useFakeTimers();
        try {
            const { wrapper, input } = render({ serverFilter: true });
            const field = wrapper.findComponent(MultiSelect);
            await input().setValue('Mara');
            await option(wrapper, 'Mara Linden').trigger('click');
            vi.advanceTimersByTime(260);
            expect(field.emitted('search')).toEqual([['Mara']]);
        } finally {
            vi.useRealTimers();
        }
    });

    it('offers no create row for a term that names an option, folded as the search folds', async () => {
        const { wrapper, input } = render({
            creatable: true,
            options: [...mechanics, { value: 'jorg', label: 'Jörg Weißmann' }],
        });
        for (const term of ['tomas oyelaran', 'JORG WEISSMANN', ' jörg weißmann ']) {
            await input().setValue(term);
            expect(wrapper.text(), term).not.toContain('Create “');
        }
        // `oe` is no fold of `ö`, so a near name is still offered.
        await input().setValue('joerg weissmann');
        expect(wrapper.text()).toContain('Create “joerg weissmann”');
    });

    it('draws the loading line and the empty line', async () => {
        const { wrapper, input } = render({ loading: true });
        await input().trigger('click');
        expect(wrapper.get('[role="listbox"]').text()).toBe('Loading…');
        const empty = render({ emptyText: 'No mechanic by that name.' });
        await empty.input().setValue('zz');
        expect(empty.wrapper.get('[role="listbox"]').text()).toBe('No mechanic by that name.');
    });

    describe('after the review', () => {
        async function press(el: Element, key: string, init: KeyboardEventInit = {}) {
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            el.dispatchEvent(event);
            await nextTick();
            await nextTick();
            return event;
        }

        it('closes the list and keeps a Dialog open on one Escape, and closes it on the next', async () => {
            const open = ref(true);
            const Host = defineComponent({
                setup() {
                    const value = ref<string[]>([]);
                    return () =>
                        h(
                            Dialog,
                            {
                                open: open.value,
                                title: 'Job',
                                'onUpdate:open': (next: boolean) => (open.value = next),
                            },
                            () =>
                                h(MultiSelect, {
                                    modelValue: value.value,
                                    options: mechanics,
                                    'onUpdate:modelValue': (next: string[]) => (value.value = next),
                                }),
                        );
                },
            });
            mounted.push(mount(Host, { attachTo: document.body }));
            await wait(20);
            const input = () =>
                document.querySelector<HTMLInputElement>('[data-slot="multi-select-input"]')!;
            await press(input(), 'ArrowDown');
            expect(document.querySelector('[role="listbox"]')).not.toBeNull();
            await press(input(), 'Escape');
            await wait(20);
            expect(document.querySelector('[role="listbox"]')).toBeNull();
            expect(open.value).toBe(true);
            await press(input(), 'Escape');
            await wait(20);
            expect(open.value).toBe(false);
        });

        it('unfolds on the first Backspace and removes only a chip that can be seen', async () => {
            const { wrapper, input, changes } = render({
                modelValue: ['mara', 'tomas', 'pavel'],
                maxVisible: 1,
            });
            await press(input().element, 'Backspace');
            expect(changes).toEqual([]);
            expect(wrapper.findAll('li [data-slot="chip-label"]')).toHaveLength(3);
            expect(wrapper.get('[role="status"]').text()).toBe(
                'All chosen are shown: 3. Backspace again removes Pavel Idris.',
            );
            await press(input().element, 'Backspace');
            expect(changes.at(-1)).toEqual(['mara', 'tomas']);
        });

        it('removes one chip per press of a held Backspace, and ticks once on a held Enter', async () => {
            const { input, changes } = render({ modelValue: ['mara', 'tomas'] });
            await press(input().element, 'Backspace');
            await press(input().element, 'Backspace', { repeat: true });
            await press(input().element, 'Backspace', { repeat: true });
            expect(changes).toEqual([['mara']]);
            await press(input().element, 'ArrowDown');
            await press(input().element, 'ArrowDown');
            await press(input().element, 'ArrowDown');
            await press(input().element, 'Enter');
            await press(input().element, 'Enter', { repeat: true });
            expect(changes).toEqual([['mara'], ['mara', 'pavel']]);
        });

        it('keeps a ticked row second line in the muted ink the page draws', async () => {
            const { wrapper, input } = render({ modelValue: ['mara'] });
            await input().trigger('click');
            const description = option(wrapper, 'Mara Linden').get('[id$="-description"]');
            expect(description.classes()).toContain('text-muted-foreground');
            expect(description.attributes('class')).not.toContain('group-aria-selected/option:');
        });

        it('draws no chevron when read only or disabled, and no placeholder when read only', () => {
            const view = render({
                modelValue: ['mara'],
                readonly: true,
                placeholder: 'Add a mechanic',
            });
            expect(view.wrapper.find('[data-chevron]').exists()).toBe(false);
            expect(view.input().attributes('placeholder')).toBeUndefined();
            const off = render({
                modelValue: ['mara'],
                disabled: true,
                placeholder: 'Add a mechanic',
            });
            expect(off.wrapper.find('[data-chevron]').exists()).toBe(false);
            expect(off.input().attributes('placeholder')).toBe('Add a mechanic');
        });

        it('says the limit is reached only at the limit', () => {
            const shut = render({ pickerDisabled: true, placeholder: 'Add a mechanic' });
            expect(shut.input().attributes('placeholder')).toBe('Add a mechanic');
            const full = render({ modelValue: ['mara'], max: 1 });
            expect(full.input().attributes('placeholder')).toBe('Limit reached');
        });

        it('draws a value that holds one id twice without a duplicate key', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            try {
                const { model } = render({ modelValue: ['mara', 'tomas'] });
                // Vue checks keys as it patches a reordered list, so the repeat arrives so.
                model.value = ['tomas', 'mara', 'pavel', 'mara'];
                await nextTick();
                expect(warn.mock.calls.flat().join(' ')).not.toMatch(/Duplicate keys/);
                expect(removeButtons()).toHaveLength(4);
            } finally {
                warn.mockRestore();
            }
        });

        it('keeps the fold toggle of a disabled field at the field fade alone', async () => {
            const { wrapper } = render({
                modelValue: ['mara', 'tomas', 'pavel'],
                maxVisible: 1,
                disabled: true,
            });
            const toggle = wrapper.get('button[aria-label="Show 2 more chosen"]');
            expect(toggle.attributes('disabled')).toBeUndefined();
            await toggle.trigger('click');
            expect(wrapper.findAll('li [data-slot="chip-label"]')).toHaveLength(3);
        });

        it('names the list by the field aria-label when no label element names it', async () => {
            const { wrapper, input } = render({ 'aria-label': 'Mechanics' });
            await input().trigger('click');
            expect(wrapper.get('[role="listbox"]').attributes('aria-label')).toBe('Mechanics');
        });

        it('closes the list when ArrowLeft leaves the input for a chip, and on Escape there', async () => {
            const { wrapper, input } = render({ modelValue: ['mara'] });
            await input().trigger('click');
            expect(wrapper.find('[role="listbox"]').exists()).toBe(true);
            await press(input().element, 'ArrowLeft');
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Mara Linden');
            expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
            await input().trigger('click');
            const button = removeButtons()[0]!;
            button.focus();
            expect((await press(button, 'Escape')).defaultPrevented).toBe(true);
            expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
        });

        it('closes the list from a chip on one Escape inside a Dialog, and the dialog next', async () => {
            const open = ref(true);
            const Host = defineComponent({
                setup() {
                    const value = ref<string[]>(['mara']);
                    return () =>
                        h(
                            Dialog,
                            {
                                open: open.value,
                                title: 'Job',
                                'onUpdate:open': (next: boolean) => (open.value = next),
                            },
                            () =>
                                h(MultiSelect, {
                                    modelValue: value.value,
                                    options: mechanics,
                                    'onUpdate:modelValue': (next: string[]) => (value.value = next),
                                }),
                        );
                },
            });
            mounted.push(mount(Host, { attachTo: document.body }));
            await wait(20);
            const input = () =>
                document.querySelector<HTMLInputElement>('[data-slot="multi-select-input"]')!;
            await press(input(), 'ArrowDown');
            expect(document.querySelector('[role="listbox"]')).not.toBeNull();
            const chip = document.querySelector<HTMLButtonElement>(
                '[aria-label="Remove Mara Linden"]',
            )!;
            chip.focus();
            await press(chip, 'Escape');
            await wait(20);
            expect(document.querySelector('[role="listbox"]')).toBeNull();
            expect(open.value).toBe(true);
            await press(chip, 'Escape');
            await wait(20);
            expect(open.value).toBe(false);
        });
    });
});

describe('MultiSelect types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, role or autocomplete, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof MultiSelect>['$props']>[] = [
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
