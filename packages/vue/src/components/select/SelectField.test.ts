import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { provideUiLabels } from '../../labels';
import FormField from '../form-field/FormField.vue';
import SelectField from './SelectField.vue';
import type { SelectFieldOption } from './types';

// Hooks run last-registered first: the wrappers unmount, then the body is emptied.
afterEach(() => {
    document.body.innerHTML = '';
});
enableAutoUnmount(afterEach);

const sizes: readonly SelectFieldOption[] = [
    { value: 's', label: 'Small' },
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large' },
    { value: 'xl', label: 'XL', disabled: true },
];

/** The engine mounts the list across turns, so a step waits on a real timer. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 30));

const trigger = (): HTMLElement => document.body.querySelector('[role="combobox"]')!;
const options = (): HTMLElement[] => [
    ...document.body.querySelectorAll<HTMLElement>('[role="option"]'),
];
const option = (name: string): HTMLElement => {
    const found = options().find((o) => o.textContent?.trim() === name);
    if (!found) throw new Error(`the open list offers no option named "${name}"`);
    return found;
};

/** The documented path: focus the trigger, press Enter, then press the option. */
async function choose(name: string): Promise<void> {
    trigger().focus();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();
    const row = option(name);
    row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
    row.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }),
    );
    await settle();
}

const mountField = (props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) =>
    mount(SelectField, {
        props: { options: sizes, ...props },
        attrs,
        attachTo: document.body,
    });

const kinds: readonly SelectFieldOption[] = [
    { value: 'service', label: 'Full service', group: 'Workshop' },
    { value: 'note', label: 'Counter note' },
    { value: 'sale', label: 'Part sale', group: 'Shop' },
    { value: 'repair', label: 'Repair', group: 'Workshop' },
    { value: 'call', label: 'Phone call', group: '' },
    { value: '', label: 'Never drawn', group: 'Nothing' },
];

/** The open list as its runs: each heading (or `null`) with its rows. */
const runs = () => {
    const runOf = (row: HTMLElement) => row.parentElement!;
    return [...new Set(options().map(runOf))].map((run) => ({
        heading: run.querySelector('[data-slot="select-label"]')?.textContent?.trim() ?? null,
        rows: [...run.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim()),
    }));
};

describe('SelectField', () => {
    it('draws one tag as a full-width select', () => {
        const wrapper = mountField();
        const classes = wrapper.get('[data-slot="select-trigger"]').classes();
        expect(classes).toContain('w-full');
        expect(classes).not.toContain('w-fit');
    });

    it('lists the options and chooses one', async () => {
        const wrapper = mountField();
        await choose('Medium');
        expect(wrapper.emitted('update:modelValue')).toEqual([['m']]);
    });

    describe('groups', () => {
        it('draws one labelled group per heading, and the rest as one run', async () => {
            mountField({ options: kinds });
            trigger().focus();
            trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            await settle();
            expect(runs()).toEqual([
                { heading: 'Workshop', rows: ['Full service', 'Repair'] },
                { heading: null, rows: ['Counter note', 'Phone call'] },
                { heading: 'Shop', rows: ['Part sale'] },
            ]);
            const groups = [...document.body.querySelectorAll('[role="group"]')];
            expect(
                groups.map(
                    (g) => document.getElementById(g.getAttribute('aria-labelledby')!)?.textContent,
                ),
            ).toEqual(['Workshop', 'Shop']);
        });

        it('draws no group and no wrapper where no option has one', async () => {
            mountField();
            trigger().focus();
            trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            await settle();
            expect(document.body.querySelector('[role="group"]')).toBeNull();
            expect(options()[0]!.parentElement!.hasAttribute('data-position')).toBe(true);
        });

        it('keeps the empty entry first, beside a leading group and in a leading run', async () => {
            mountField({ options: kinds, emptyLabel: 'All' });
            trigger().focus();
            trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            await settle();
            expect(options()[0]!.textContent?.trim()).toBe('All');
            expect(runs()[0]).toEqual({ heading: null, rows: ['All'] });
        });

        it('puts the empty entry into a leading run', async () => {
            mountField({ options: [kinds[1]!, kinds[0]!], emptyLabel: 'All' });
            trigger().focus();
            trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            await settle();
            expect(runs()[0]).toEqual({ heading: null, rows: ['All', 'Counter note'] });
        });

        it('walks and types ahead over the list as it is drawn', async () => {
            mountField({ options: kinds });
            trigger().focus();
            trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            await settle();
            const press = async (key: string) => {
                document.activeElement!.dispatchEvent(
                    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
                );
                await settle();
                return document.activeElement?.textContent?.trim();
            };
            expect(await press('Home')).toBe('Full service');
            expect(await press('ArrowDown')).toBe('Repair');
            expect(await press('ArrowDown')).toBe('Counter note');
            expect(await press('p')).toBe('Phone call');
        });

        it('chooses an option of a group and submits it with a form', async () => {
            const wrapper = mountField({ options: kinds, emptyLabel: 'All', name: 'kind' });
            await choose('Repair');
            expect(wrapper.emitted('update:modelValue')).toEqual([['repair']]);
            const native = document.body.querySelector<HTMLSelectElement>('select[name="kind"]')!;
            expect(native.value).toBe('repair');
            expect(trigger().textContent?.trim()).toBe('Repair');
        });
    });

    it('draws a disabled option disabled', async () => {
        mountField();
        trigger().focus();
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'Small',
            'Medium',
            'Large',
            'XL',
        ]);
        expect(option('XL').getAttribute('aria-disabled')).toBe('true');
    });

    it("uses the label contract's placeholder", () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ selectPlaceholder: 'Pick a size…' });
                return () => h(SelectField, { options: sizes });
            },
        });
        const host = mount(Host, { attachTo: document.body });
        expect(host.get('[data-slot="select-trigger"]').text()).toBe('Pick a size…');
        host.unmount();
        expect(mountField().get('[data-slot="select-trigger"]').text()).toBe('Select…');
    });

    it('takes a placeholder of its own', () => {
        const wrapper = mountField({ placeholder: 'Frame size' });
        expect(wrapper.get('[data-slot="select-trigger"]').text()).toBe('Frame size');
    });

    it('does not draw an option with an empty value', async () => {
        mountField({ options: [{ value: '', label: 'None' }, ...sizes] });
        trigger().focus();
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle();
        expect(options().map((o) => o.textContent?.trim())).not.toContain('None');
        expect(options()).toHaveLength(4);
    });

    it('lands id, aria-describedby and aria-invalid on the trigger', () => {
        const wrapper = mount(
            {
                components: { FormField, SelectField },
                setup: () => ({ sizes }),
                template: `<FormField label="Frame size" error="Choose a size.">
                    <template #default="{ id, describedBy }">
                        <SelectField :id="id" :aria-describedby="describedBy" aria-invalid="true" :options="sizes" />
                    </template>
                    <template #note>Measured from the seat tube.</template>
                </FormField>`,
            },
            { attachTo: document.body },
        );
        const button = wrapper.get('[data-slot="select-trigger"]');
        const label = wrapper.get('label');
        expect(label.attributes('for')).toBe(button.attributes('id'));
        const described = button.attributes('aria-describedby')!.split(' ');
        const texts = described.map((id) => document.getElementById(id)?.textContent?.trim());
        expect(texts).toEqual(['Measured from the seat tube.', 'Choose a size.']);
        expect(button.attributes('aria-invalid')).toBe('true');
        expect(button.classes()).toContain('aria-invalid:border-destructive');
        // Nothing of the attributes lands anywhere else.
        expect(wrapper.findAll('[aria-invalid]')).toHaveLength(1);
    });

    it('disables the trigger', () => {
        const wrapper = mountField({ disabled: true });
        expect(wrapper.get('[data-slot="select-trigger"]').attributes('disabled')).toBeDefined();
    });

    it('keeps a value the options do not hold', async () => {
        const wrapper = mountField({ modelValue: 'xxl', placeholder: 'Frame size' });
        await settle();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        // The placeholder's words, as the React field shows them; the trigger is not marked as
        // showing a placeholder, because a value is held.
        expect(wrapper.get('[data-slot="select-value"]').text()).toBe('Frame size');
        expect(wrapper.get('[data-slot="select-trigger"]').attributes('data-placeholder')).toBe(
            undefined,
        );
        expect(wrapper.props('modelValue')).toBe('xxl');
    });

    it("shows the chosen option's current words after a rename under the same value", async () => {
        const wrapper = mountField({ modelValue: 'm' });
        await settle();
        expect(trigger().textContent?.trim()).toBe('Medium');
        trigger().focus();
        await wrapper.setProps({
            options: sizes.map((o) => (o.value === 'm' ? { ...o, label: 'Medium frame' } : o)),
        });
        await settle();
        expect(trigger().textContent?.trim()).toBe('Medium frame');
        expect(document.activeElement).toBe(trigger());
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('renames the trigger while the list is open, and keeps it open', async () => {
        const wrapper = mountField({ modelValue: 'm' });
        trigger().focus();
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle();
        const focused = document.activeElement;
        await wrapper.setProps({
            options: sizes.map((o) => (o.value === 'm' ? { ...o, label: 'Medium frame' } : o)),
        });
        await settle();
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        expect(option('Medium frame')).toBeTruthy();
        expect(document.activeElement).toBe(focused);
        expect(trigger().querySelector('[data-slot="select-value"]')!.textContent).toBe(
            'Medium frame',
        );
    });

    it('renames the trigger of a field that keeps its own value', async () => {
        const wrapper = mountField();
        await choose('Large');
        await wrapper.setProps({
            options: sizes.map((o) => (o.value === 'l' ? { ...o, label: 'Large frame' } : o)),
        });
        await settle();
        expect(trigger().textContent?.trim()).toBe('Large frame');
    });

    it('shows the placeholder for a chosen option whose label is empty', async () => {
        mountField({
            options: sizes.map((o) => (o.value === 'm' ? { ...o, label: '' } : o)),
            modelValue: 'm',
            placeholder: 'Frame size',
        });
        await settle();
        expect(trigger().textContent?.trim()).toBe('Frame size');
    });

    it('keeps its own value when uncontrolled', async () => {
        mountField();
        await choose('Large');
        expect(trigger().textContent?.trim()).toBe('Large');
    });

    it('follows a parent that owns the value', async () => {
        const chosen = ref('s');
        const wrapper = mount(
            {
                components: { SelectField },
                setup: () => ({ chosen, sizes }),
                template: `<SelectField v-model="chosen" :options="sizes" />`,
            },
            { attachTo: document.body },
        );
        // The closed list registers its options on a later turn, and the label comes from them.
        await settle();
        expect(wrapper.get('[data-slot="select-trigger"]').text()).toBe('Small');
        await choose('Medium');
        expect(chosen.value).toBe('m');
    });

    it('submits through name', async () => {
        mount(
            {
                components: { SelectField },
                setup: () => ({ sizes }),
                template: `<form><SelectField name="frame" model-value="l" required :options="sizes" /></form>`,
            },
            { attachTo: document.body },
        );
        await settle();
        const form = document.body.querySelector('form')!;
        expect(new FormData(form).get('frame')).toBe('l');
        expect(form.querySelector('select')?.required).toBe(true);
    });

    it('merges a consumer class on the trigger', () => {
        const wrapper = mountField({}, { class: 'w-64' });
        const classes = wrapper.get('[data-slot="select-trigger"]').classes();
        expect(classes).toContain('w-64');
        expect(classes).not.toContain('w-full');
    });

    it('takes the small size', () => {
        const wrapper = mountField({ size: 'sm' });
        expect(wrapper.get('[data-slot="select-trigger"]').attributes('data-size')).toBe('sm');
    });

    it('follows the documented test path', async () => {
        const wrapper = mount(
            {
                components: { FormField, SelectField },
                setup: () => ({ sizes }),
                template: `<FormField label="Frame size">
                    <template #default="{ id, describedBy }">
                        <SelectField :id="id" :aria-describedby="describedBy" :options="sizes" />
                    </template>
                </FormField>`,
            },
            { attachTo: document.body },
        );
        // Find the trigger by its role and name, open it with focus and Enter, press the option.
        const named = [...document.body.querySelectorAll<HTMLElement>('[role="combobox"]')].find(
            (el) => document.querySelector(`label[for="${el.id}"]`)?.textContent === 'Frame size',
        )!;
        named.focus();
        named.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle();
        const row = option('Medium');
        row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
        row.dispatchEvent(
            new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }),
        );
        await settle();
        expect(wrapper.findComponent(SelectField).emitted('update:modelValue')).toEqual([['m']]);
    });
});

describe('SelectField emptyLabel', () => {
    const categories: readonly SelectFieldOption[] = [
        { value: 'tyres', label: 'Tyres' },
        { value: 'brakes', label: 'Brakes' },
        { value: 'drivetrain', label: 'Drivetrain' },
    ];
    const SENTINEL = '__brix-select-empty-entry__';

    async function openList(): Promise<void> {
        trigger().focus();
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle();
    }

    it('draws a leading entry with the label', async () => {
        mountField({ options: categories, emptyLabel: 'All' });
        await openList();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'All',
            'Tyres',
            'Brakes',
            'Drivetrain',
        ]);
    });

    it.each([
        ['no value', undefined],
        ['null', null],
        ["''", ''],
    ])('shows the entry, checked, while the value is %s', async (_, modelValue) => {
        const wrapper = mountField({ options: categories, emptyLabel: 'All', modelValue });
        await settle();
        expect(wrapper.get('[data-slot="select-value"]').text()).toBe('All');
        expect(trigger().hasAttribute('data-placeholder')).toBe(false);
        await openList();
        expect(option('All').getAttribute('aria-selected')).toBe('true');
        expect(option('Tyres').getAttribute('aria-selected')).toBe('false');
    });

    it('emits null for the entry', async () => {
        const wrapper = mountField({ options: categories, emptyLabel: 'All', modelValue: 'tyres' });
        await settle();
        await choose('All');
        expect(wrapper.emitted('update:modelValue')).toEqual([[null]]);
    });

    it('returns to the entry when uncontrolled', async () => {
        const wrapper = mountField({ options: categories, emptyLabel: 'All' });
        await choose('Brakes');
        expect(trigger().textContent?.trim()).toBe('Brakes');
        await choose('All');
        expect(trigger().textContent?.trim()).toBe('All');
        expect(wrapper.emitted('update:modelValue')).toEqual([['brakes'], [null]]);
    });

    it('follows a parent that owns a nullable value', async () => {
        const chosen = ref<string | null>('brakes');
        mount(
            {
                components: { SelectField },
                setup: () => ({ chosen, categories }),
                template: `<SelectField v-model="chosen" empty-label="All" :options="categories" />`,
            },
            { attachTo: document.body },
        );
        await settle();
        expect(trigger().textContent?.trim()).toBe('Brakes');
        await choose('All');
        expect(chosen.value).toBe(null);
        expect(trigger().textContent?.trim()).toBe('All');
    });

    it("submits '' for the entry and never shows the sentinel", async () => {
        mount(
            {
                components: { SelectField },
                setup: () => ({ categories }),
                template: `<form><SelectField name="category" empty-label="All" :options="categories" /></form>`,
            },
            { attachTo: document.body },
        );
        await settle();
        const form = document.body.querySelector('form')!;
        expect(new FormData(form).get('category')).toBe('');
        expect(document.body.innerHTML).not.toContain(SENTINEL);
        await openList();
        expect(document.body.innerHTML).not.toContain(SENTINEL);
        const row = option('Drivetrain');
        row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
        row.dispatchEvent(
            new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }),
        );
        await settle();
        expect(new FormData(form).getAll('category')).toEqual(['drivetrain']);
        await choose('All');
        expect(new FormData(form).getAll('category')).toEqual(['']);
        expect(document.body.innerHTML).not.toContain(SENTINEL);
    });

    it('fires one named change on the form per choice', async () => {
        const heard: [string, string][] = [];
        const onFormChange = (event: Event): void => {
            const target = event.target as HTMLSelectElement;
            heard.push([target.name, target.value]);
        };
        mount(
            {
                components: { SelectField },
                setup: () => ({ categories, onFormChange }),
                template: `<form @change="onFormChange"><SelectField name="category" empty-label="All" :options="categories" /></form>`,
            },
            { attachTo: document.body },
        );
        await settle();
        await choose('Brakes');
        await choose('All');
        expect(heard).toEqual([
            ['category', 'brakes'],
            ['category', ''],
        ]);
    });

    it('puts its native select back on its value after a form reset', async () => {
        mount(
            {
                components: { SelectField },
                setup: () => ({ categories }),
                template: `<form><SelectField name="category" empty-label="All" model-value="brakes" :options="categories" /></form>`,
            },
            { attachTo: document.body },
        );
        await settle();
        const form = document.body.querySelector('form')!;
        form.reset();
        await settle();
        expect(new FormData(form).getAll('category')).toEqual(['brakes']);
        expect(trigger().textContent?.trim()).toBe('Brakes');
    });

    it.each([
        ['undefined', undefined],
        ['null', null],
        ["''", ''],
    ])('shows the entry again when the model goes back to %s', async (_, empty) => {
        const wrapper = mountField({ options: categories, emptyLabel: 'All', modelValue: 'tyres' });
        await settle();
        await choose('Brakes');
        await wrapper.setProps({ modelValue: 'brakes' });
        await settle();
        expect(trigger().textContent?.trim()).toBe('Brakes');
        await wrapper.setProps({ modelValue: empty });
        await settle();
        expect(trigger().textContent?.trim()).toBe('All');
    });

    it('takes a later value while it keeps its own', async () => {
        const wrapper = mountField({ options: categories, emptyLabel: 'All' });
        await choose('Brakes');
        await wrapper.setProps({ modelValue: 'tyres' });
        await settle();
        expect(trigger().textContent?.trim()).toBe('Tyres');
        await wrapper.setProps({ modelValue: undefined });
        await settle();
        expect(trigger().textContent?.trim()).toBe('All');
    });

    it.each(['', '  '])('draws no entry for a blank label (%j)', async (emptyLabel) => {
        mountField({ options: categories, emptyLabel });
        await openList();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'Tyres',
            'Brakes',
            'Drivetrain',
        ]);
    });

    it('keeps the entry as created and warns once when emptyLabel comes or goes', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const wrapper = mountField({ options: categories, emptyLabel: 'All' });
        await wrapper.setProps({ emptyLabel: undefined });
        await wrapper.setProps({ emptyLabel: 'Any' });
        await wrapper.setProps({ emptyLabel: '' });
        await nextTick();
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
        await wrapper.setProps({ emptyLabel: 'Any' });
        await openList();
        expect(options()[0]!.textContent?.trim()).toBe('Any');
    });

    it('announces nothing for a refused or a repeated choice', async () => {
        const heard: string[] = [];
        const onFormChange = (event: Event): void => {
            heard.push((event.target as HTMLSelectElement).value);
        };
        mount(
            {
                components: { SelectField },
                setup: () => ({ categories, onFormChange }),
                template: `<form @change="onFormChange">
                    <SelectField name="fixed" empty-label="All" model-value="brakes" :options="categories" />
                    <SelectField name="own" empty-label="Any" :options="categories" />
                </form>`,
            },
            { attachTo: document.body },
        );
        await settle();
        const [fixed, own] = [...document.body.querySelectorAll<HTMLElement>('[role="combobox"]')];
        const pick = async (field: HTMLElement, name: string): Promise<void> => {
            field.focus();
            field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
            await settle();
            const row = option(name);
            row.dispatchEvent(
                new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }),
            );
            row.dispatchEvent(
                new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }),
            );
            await settle();
        };
        // The parent does not take the choice, so the value does not move.
        await pick(fixed!, 'Tyres');
        expect(heard).toEqual([]);
        await pick(own!, 'Brakes');
        await pick(own!, 'Brakes');
        expect(heard).toEqual(['brakes']);
    });

    it("lets the native select's own change reach the form once", async () => {
        const heard: string[] = [];
        const onFormChange = (event: Event): void => {
            heard.push((event.target as HTMLSelectElement).value);
        };
        const wrapper = mount(
            {
                components: { SelectField },
                setup: () => ({ categories, onFormChange }),
                template: `<form @change="onFormChange"><SelectField name="category" empty-label="All" :options="categories" /></form>`,
            },
            { attachTo: document.body },
        );
        await settle();
        // What autofill does: the native select takes a value and fires its own change.
        const select = document.body.querySelector<HTMLSelectElement>('select[name="category"]')!;
        select.value = 'tyres';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        await settle();
        expect(heard).toEqual(['tyres']);
        expect(trigger().textContent?.trim()).toBe('Tyres');
        expect(wrapper.findComponent(SelectField).emitted('update:modelValue')).toEqual([
            ['tyres'],
        ]);
    });

    it('puts a native select drawn later back on its value after a form reset', async () => {
        const name = ref<string | undefined>(undefined);
        mount(
            {
                components: { SelectField },
                setup: () => ({ categories, name }),
                template: `<form><SelectField :name="name" empty-label="All" model-value="brakes" :options="categories" /></form>`,
            },
            { attachTo: document.body },
        );
        await settle();
        name.value = 'category';
        await settle();
        const form = document.body.querySelector('form')!;
        form.reset();
        await settle();
        expect(new FormData(form).getAll('category')).toEqual(['brakes']);
    });

    it("keeps dropping an option whose value is ''", async () => {
        mountField({ options: [{ value: '', label: 'None' }, ...categories], emptyLabel: 'All' });
        await openList();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'All',
            'Tyres',
            'Brakes',
            'Drivetrain',
        ]);
    });
});

describe('SelectField without emptyLabel', () => {
    /** The page's markup with the engine's counted ids taken out. */
    const markup = (): string =>
        document.body.innerHTML.replace(/(reka-[a-z-]+-)v-\d+/g, '$1N').replace(/v-\d+/g, 'v-N');

    it('draws the client markup it drew before emptyLabel existed', async () => {
        // Taken from the field as it was before `emptyLabel`: no node, comment or attribute more
        // in the client's markup. On a server the native select's empty `v-for` leaves one pair of
        // fragment comments (`<!--[--><!--]-->`) after the trigger, which hydrates as the empty list
        // it is; the empty row's list sits in the closed list, which a server does not draw.
        mount(
            {
                components: { SelectField },
                setup: () => ({ sizes }),
                template: `<form><SelectField name="frame" model-value="m" :options="sizes" /></form>`,
            },
            { attachTo: document.body },
        );
        await settle();
        expect(markup()).toMatchInlineSnapshot(`
          "<div data-v-app=""><form><!-- No \`data-slot\` here: reka's \`SelectRoot\` is a provider and renders no element of
                   its own, so an attribute on it is discarded. The hooks the density rules and the
                   suites address live on \`SelectTrigger\`, \`SelectContent\` and \`SelectItem\`. --><button data-slot="select-trigger" data-size="default" class="border-muted-foreground data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive gap-1.5 rounded-lg border bg-transparent py-2 pr-2 pl-2.5 text-sm transition-colors select-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] *:data-[slot=select-value]:gap-1.5 [&amp;_svg:not([class*=size-])]:size-4 flex items-center justify-between whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 w-full" role="combobox" type="button" aria-expanded="false" aria-required="false" aria-autocomplete="none" dir="ltr" data-state="closed"><span style="pointer-events: none;" data-slot="select-value">Medium</span><span aria-hidden="true" class="text-muted-foreground pointer-events-none inline-flex"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="m6 9 6 6 6-6"></path></svg></span></button><!--teleport start--><!--teleport end--><select aria-label="frame" aria-hidden="true" tabindex="-1" style="position: absolute; border: 0px; width: 1px; height: 1px; padding: 0px; margin: -1px; overflow: hidden; clip: rect(0px, 0px, 0px, 0px); clip-path: inset(50%); white-space: nowrap; word-wrap: normal; top: -1px; left: -1px;" name="frame" value="m"><!--v-if--><option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option><option disabled="" value="xl">XL</option></select></form></div><div><!--teleport start--><!--teleport end--></div>"
        `);
        trigger().focus();
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle();
        expect(
            document.body.querySelector('[role="listbox"]')!.innerHTML.replace(/v-\d+/g, 'v-N'),
        ).toMatchInlineSnapshot(
            `"<!--v-if--><div data-reka-select-viewport="" role="presentation" data-position="item-aligned" class="data-[position=popper]:h-(--reka-select-trigger-height) data-[position=popper]:w-full data-[position=popper]:min-w-(--reka-select-trigger-width)" style="position: relative; flex: 1 1 0%; overflow: hidden auto;"><div data-slot="select-item" class="focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&amp;_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0" data-reka-collection-item="" role="option" aria-labelledby="reka-select-item-text-v-N" aria-selected="false" data-state="unchecked" tabindex="-1"><span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"><!--v-if--></span><span id="reka-select-item-text-v-N" data-slot="select-item-text">Small</span></div><div data-slot="select-item" class="focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&amp;_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0" data-reka-collection-item="" role="option" aria-labelledby="reka-select-item-text-v-N" aria-selected="true" data-state="checked" tabindex="-1" data-highlighted=""><span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"><span aria-hidden="true" data-state="checked"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 pointer-events-none"><path d="m5 12 5 5 9-10"></path></svg></span></span><span id="reka-select-item-text-v-N" data-slot="select-item-text">Medium</span></div><div data-slot="select-item" class="focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&amp;_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0" data-reka-collection-item="" role="option" aria-labelledby="reka-select-item-text-v-N" aria-selected="false" data-state="unchecked" tabindex="-1"><span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"><!--v-if--></span><span id="reka-select-item-text-v-N" data-slot="select-item-text">Large</span></div><div data-slot="select-item" class="focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&amp;_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0" data-reka-collection-item="" role="option" aria-labelledby="reka-select-item-text-v-N" aria-selected="false" data-state="unchecked" aria-disabled="true" data-disabled=""><span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"><!--v-if--></span><span id="reka-select-item-text-v-N" data-slot="select-item-text">XL</span></div></div><style> /* Hide scrollbars cross-browser and enable momentum scroll for touch devices */ [data-reka-select-viewport] { scrollbar-width:none; -ms-overflow-style: none; -webkit-overflow-scrolling: touch; } [data-reka-select-viewport]::-webkit-scrollbar { display: none; } </style><!--v-if-->"`,
        );
    });

    it('shows the placeholder for null, as for no value', async () => {
        const wrapper = mountField({ modelValue: null, placeholder: 'Frame size' });
        await settle();
        expect(wrapper.get('[data-slot="select-value"]').text()).toBe('Frame size');
        expect(trigger().hasAttribute('data-placeholder')).toBe(true);
    });
});

describe('SelectField link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<Parameters<typeof SelectField>[0]>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
