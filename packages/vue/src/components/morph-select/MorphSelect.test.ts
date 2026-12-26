import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { provideUiLabels } from '../../labels';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import type { ComponentPublicInstance } from 'vue';
import Combobox from '../combobox/Combobox.vue';
import MorphSelect from './MorphSelect.vue';

const types = [
    { value: 'customer', label: 'Customer' },
    { value: 'job', label: 'Repair job' },
];

const mounted: ReturnType<typeof mount>[] = [];

/**
 * The entry combobox, typed by the props these cases read. `Combobox` is generic over its id
 * type, and a generic component's own type gives `findComponent` no props it can name.
 */
function entry(wrapper: ReturnType<typeof mount>) {
    return wrapper.findComponent(Combobox) as unknown as VueWrapper<
        ComponentPublicInstance<{
            options: readonly { id: number | string; label: string }[];
            loading: boolean;
            placeholder: string | undefined;
        }>
    >;
}

function mountInDocument(props: Record<string, unknown>) {
    const wrapper = mount(MorphSelect, { props: props as never, attachTo: document.body });
    mounted.push(wrapper);
    return wrapper;
}

afterEach(() => {
    while (mounted.length > 0) {
        mounted.pop()?.unmount();
    }
    // The type select renders its list in a portal on `document.body`; `chooseType` looks the
    // options up there, so a leftover list from one case must not be visible to the next.
    document.body.innerHTML = '';
});

/** Reka's select opens asynchronously and its content is mounted by a `Presence`. */
async function settle(): Promise<void> {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 30));
    await flushPromises();
}

/**
 * Picks a type the way a user does: open the select from its own trigger, then choose the
 * option by its visible label. The list is portaled to `document.body` and reka selects on
 * `pointerup`, so the option is looked up there and the event is dispatched on it.
 *
 * This is the only thing that makes the `@update:model-value` binding on the internal
 * `Select` a tested line. The suite used to reach past it into an exposed `onTypeChange`,
 * and deleting that binding left all fourteen cases green.
 */
async function chooseType(wrapper: ReturnType<typeof mount>, label: string): Promise<void> {
    const trigger = wrapper.get('[data-testid="morph-type"]');
    (trigger.element as HTMLElement).focus();
    await trigger.trigger('keydown', { key: 'ArrowDown' });
    await settle();

    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
        (el) => el.textContent?.trim() === label,
    );
    if (option === undefined) {
        throw new Error(`the open type select offers no option labelled "${label}"`);
    }
    option.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
    option.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }),
    );
    await settle();
}

describe('MorphSelect', () => {
    it('fetches options for the type chosen in the select, through the select', async () => {
        const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
        const wrapper = mountInDocument({ modelValue: null, types, search });

        await chooseType(wrapper, 'Customer');

        expect(search).toHaveBeenCalledWith('customer', '');
        expect(wrapper.get('[data-testid="morph-type"]').text()).toContain('Customer');
    });

    it('neither reports null nor searches again when the chosen type is chosen again', async () => {
        const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
        const wrapper = mountInDocument({ modelValue: null, types, search });
        await chooseType(wrapper, 'Customer');
        expect(search).toHaveBeenCalledTimes(1);
        expect(wrapper.emitted('update:modelValue')).toHaveLength(1);

        wrapper.findComponent(Combobox).vm.$emit('update:modelValue', 7);
        await wrapper.vm.$nextTick();
        expect(wrapper.emitted('update:modelValue')).toHaveLength(2);

        await chooseType(wrapper, 'Customer');

        expect(search).toHaveBeenCalledTimes(1);
        expect(wrapper.emitted('update:modelValue')).toHaveLength(2);
        expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toEqual({
            type: 'customer',
            id: 7,
        });
    });

    describe('a search answer that is no longer the latest', () => {
        function deferred<T>() {
            let resolve!: (value: T) => void;
            const promise = new Promise<T>((r) => (resolve = r));
            return { promise, resolve };
        }
        type Answer = { id: number; label: string }[];
        const entries = (wrapper: ReturnType<typeof mount>) => entry(wrapper).props('options');

        it('is dropped when the type changed while it was pending', async () => {
            const first = deferred<Answer>();
            const second = deferred<Answer>();
            const search = vi
                .fn()
                .mockReturnValueOnce(first.promise)
                .mockReturnValueOnce(second.promise);
            const wrapper = mountInDocument({ modelValue: null, types, search });

            await chooseType(wrapper, 'Customer');
            await chooseType(wrapper, 'Repair job');
            second.resolve([{ id: 9, label: 'Job 4821: brake service' }]);
            await settle();
            first.resolve([{ id: 7, label: 'Marta Lindqvist' }]);
            await settle();

            expect(search).toHaveBeenNthCalledWith(1, 'customer', '');
            expect(search).toHaveBeenNthCalledWith(2, 'job', '');
            expect(entries(wrapper)).toEqual([{ id: 9, label: 'Job 4821: brake service' }]);
            expect(entry(wrapper).props('loading')).toBe(false);
        });

        it('leaves the field loading while the latest request is still pending', async () => {
            const first = deferred<Answer>();
            const second = deferred<Answer>();
            const search = vi
                .fn()
                .mockReturnValueOnce(first.promise)
                .mockReturnValueOnce(second.promise);
            const wrapper = mountInDocument({ modelValue: null, types, search });

            await chooseType(wrapper, 'Customer');
            await chooseType(wrapper, 'Repair job');
            first.resolve([{ id: 7, label: 'Marta Lindqvist' }]);
            await settle();

            expect(entries(wrapper)).toEqual([]);
            expect(entry(wrapper).props('loading')).toBe(true);
            second.resolve([{ id: 9, label: 'Job 4821: brake service' }]);
            await settle();
            expect(entries(wrapper)).toEqual([{ id: 9, label: 'Job 4821: brake service' }]);
            expect(entry(wrapper).props('loading')).toBe(false);
        });

        it('does not reopen a list the person has closed', async () => {
            const slow = deferred<Answer>();
            const search = vi.fn().mockResolvedValueOnce([]).mockReturnValueOnce(slow.promise);
            const wrapper = mountInDocument({ modelValue: null, types, search });
            await chooseType(wrapper, 'Customer');

            const input = wrapper.get('[data-testid="combobox-input"]');
            await input.trigger('focus');
            await input.setValue('mar');
            await new Promise((resolve) => setTimeout(resolve, 300));
            expect(search).toHaveBeenLastCalledWith('customer', 'mar');
            await input.trigger('keydown', { key: 'Escape' });
            expect(wrapper.find('[role="listbox"]').exists()).toBe(false);

            slow.resolve([{ id: 7, label: 'Marta Lindqvist' }]);
            await settle();

            expect(entries(wrapper)).toEqual([{ id: 7, label: 'Marta Lindqvist' }]);
            expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
        });
    });

    it('shows an English type placeholder by default, not one language of the first consumer', () => {
        const wrapper = mount(MorphSelect, { props: { modelValue: null, types, search: vi.fn() } });

        expect(wrapper.get('[data-testid="morph-type"]').text()).toContain('Choose a type…');
    });

    it('lets a caller override the type placeholder', () => {
        const wrapper = mount(MorphSelect, {
            props: { modelValue: null, types, search: vi.fn(), placeholder: 'Related to…' },
        });

        expect(wrapper.get('[data-testid="morph-type"]').text()).toContain('Related to…');
    });

    it('defaults the entity Combobox placeholder to "Find an entry…"', async () => {
        const search = vi.fn().mockResolvedValue([]);
        const wrapper = mount(MorphSelect, { props: { modelValue: null, types, search } });
        expect(entry(wrapper).props('placeholder')).toBe('Find an entry…');
    });

    it('lets a caller override the entity Combobox placeholder', async () => {
        const search = vi.fn().mockResolvedValue([]);
        const wrapper = mount(MorphSelect, {
            props: { modelValue: null, types, search, entityPlaceholder: 'Pick a customer…' },
        });
        expect(entry(wrapper).props('placeholder')).toBe('Pick a customer…');
    });

    it('emits {type,id} when an entity is chosen', async () => {
        const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
        const wrapper = mountInDocument({ modelValue: null, types, search });
        await chooseType(wrapper, 'Customer');

        wrapper.findComponent(Combobox).vm.$emit('update:modelValue', 7);
        await wrapper.vm.$nextTick();

        expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toEqual({
            type: 'customer',
            id: 7,
        });
    });

    it('emits null when the entity is cleared', async () => {
        const search = vi.fn().mockResolvedValue([]);
        const wrapper = mount(MorphSelect, {
            props: { modelValue: { type: 'customer', id: 7 }, types, search },
        });
        wrapper.findComponent(Combobox).vm.$emit('update:modelValue', null);
        await wrapper.vm.$nextTick();
        expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toBeNull();
    });

    it('seeds the initial option label so the Combobox shows it without a search', async () => {
        const search = vi.fn();
        const wrapper = mount(MorphSelect, {
            props: {
                modelValue: { type: 'customer', id: 7 },
                types,
                search,
                initialOption: { id: 7, label: 'Marta Lindqvist' },
            },
        });
        await wrapper.vm.$nextTick();

        expect(
            (wrapper.get('[data-testid="combobox-input"]').element as HTMLInputElement).value,
        ).toBe('Marta Lindqvist');
        expect(search).not.toHaveBeenCalled();
    });

    it('seeds the label when modelValue and initialOption arrive after mount (async edit load)', async () => {
        const search = vi.fn();
        const wrapper = mount(MorphSelect, {
            props: { modelValue: null, types, search },
        });
        await wrapper.vm.$nextTick();
        const input = wrapper.get('[data-testid="combobox-input"]').element as HTMLInputElement;
        expect(input.value).toBe('');

        await wrapper.setProps({
            modelValue: { type: 'customer', id: 7 },
            initialOption: { id: 7, label: 'Marta Lindqvist' },
        });
        await wrapper.vm.$nextTick();

        expect(input.value).toBe('Marta Lindqvist');
        expect(search).not.toHaveBeenCalled();
    });

    it('keeps the newly chosen type after the emitted-null model round-trips back through the parent (regression)', async () => {
        // onTypeChange emits `update:modelValue = null` by design (a type change clears the
        // entity). A parent that binds the model round-trips that null straight back into
        // `modelValue` — the watcher must not wipe the type the user just picked when that
        // happens.
        const search = vi.fn().mockResolvedValue([{ id: 9, label: 'Job 4821: brake service' }]);
        const wrapper = mountInDocument({ modelValue: { type: 'customer', id: 7 }, types, search });

        await chooseType(wrapper, 'Repair job');

        const emittedNull = wrapper.emitted('update:modelValue')?.at(-1)?.[0];
        expect(emittedNull).toBeNull();

        // Simulate the parent's v-model binding round-tripping the emitted null back in.
        await wrapper.setProps({ modelValue: emittedNull as { type: string; id: number } | null });
        await wrapper.vm.$nextTick();

        // The type survived, which is observable rather than read off the instance: the
        // trigger still shows it, and the next entity is emitted under it.
        expect(wrapper.get('[data-testid="morph-type"]').text()).toContain('Repair job');

        wrapper.findComponent(Combobox).vm.$emit('update:modelValue', 9);
        await wrapper.vm.$nextTick();

        expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toEqual({
            type: 'job',
            id: 9,
        });
    });

    it('names the entry combobox, which the field label cannot also name', () => {
        const search = vi.fn();
        const named = mount(MorphSelect, {
            props: { modelValue: null, types, search, entityLabel: 'Customer record' },
        });
        expect(named.get('[data-testid="combobox-input"]').attributes('aria-label')).toBe(
            'Customer record',
        );
        const plain = mount(MorphSelect, { props: { modelValue: null, types, search } });
        expect(plain.get('[data-testid="combobox-input"]').attributes('aria-label')).toBe('Entry');
    });

    // Mounted through MorphSelect, because that is what a consumer mounts: a slot that works on
    // the bare combobox and never arrives through its wrapper is the defect this guards.
    it('lets a consumer replace the entry clear glyph through MorphSelect', () => {
        const search = vi.fn();
        const props = {
            modelValue: { type: 'customer', id: 7 },
            types,
            search,
            initialOption: { id: 7, label: 'Marta Lindqvist' },
        };
        const plain = mount(MorphSelect, { props });
        expect(plain.find('[aria-label="Clear selection"] svg').exists()).toBe(true);

        const custom = mount(MorphSelect, {
            props,
            slots: { 'clear-icon': '<b data-testid="mine">x</b>' },
        });
        const button = custom.get('[aria-label="Clear selection"]');
        expect(button.find('[data-testid="mine"]').exists()).toBe(true);
        expect(button.find('svg').exists()).toBe(false);
    });

    describe('with the keyboard', () => {
        it('chooses an entity with the arrow keys and Enter, once a type is set', async () => {
            const search = vi.fn().mockResolvedValue([
                { id: 7, label: 'Marta Lindqvist' },
                { id: 8, label: 'Dev Patel' },
            ]);
            const wrapper = mountInDocument({ modelValue: null, types, search });
            await chooseType(wrapper, 'Customer');

            const input = wrapper.get('[data-testid="combobox-input"]');
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'Enter' });

            expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toEqual({
                type: 'customer',
                id: 8,
            });
        });

        it('hands the id and the description a form field gives it to the type trigger', () => {
            const wrapper = mount(MorphSelect, {
                props: { modelValue: null, types, search: vi.fn() },
                attrs: { id: 'related', 'aria-describedby': 'related-error', class: 'w-96' },
            });
            const trigger = wrapper.get('[data-testid="morph-type"]');
            expect(trigger.attributes('id')).toBe('related');
            expect(trigger.attributes('aria-describedby')).toBe('related-error');
            expect(wrapper.classes()).toContain('w-96');
            expect(trigger.classes()).not.toContain('w-96');
        });

        /**
         * Two controls make one value, so one invalid field marks both halves. `id` and
         * `aria-describedby` go to the type trigger alone because they name a single control,
         * but `aria-invalid` is about the value: a red edge on the type with a plain edge on
         * the entry beside it reads as "the type is wrong".
         */
        it('marks both halves invalid, not just the one the attributes land on', () => {
            const wrapper = mount(MorphSelect, {
                props: { modelValue: null, types, search: vi.fn() },
                attrs: { 'aria-invalid': 'true' },
            });

            expect(wrapper.get('[data-testid="morph-type"]').attributes('aria-invalid')).toBe(
                'true',
            );
            const entry = wrapper.get('[data-testid="combobox-input"]');
            expect(entry.attributes('aria-invalid')).toBe('true');
            // And on the element the entry's edge is drawn on, which is the input's parent.
            expect(entry.element.parentElement!.getAttribute('aria-invalid')).toBe('true');
        });

        it('leaves both halves unmarked when the field is valid', () => {
            const wrapper = mount(MorphSelect, {
                props: { modelValue: null, types, search: vi.fn() },
            });

            expect(
                wrapper.get('[data-testid="morph-type"]').attributes('aria-invalid'),
            ).toBeUndefined();
            expect(
                wrapper.get('[data-testid="combobox-input"]').attributes('aria-invalid'),
            ).toBeUndefined();
        });

        it('has a type trigger a keyboard can reach: a button, not a div with a handler', () => {
            const wrapper = mount(MorphSelect, {
                props: { modelValue: null, types, search: vi.fn() },
            });
            const trigger = wrapper.get('[data-testid="morph-type"]');
            expect(trigger.element.tagName).toBe('BUTTON');
            expect(trigger.attributes('tabindex')).not.toBe('-1');
        });
    });

    describe('the label contract', () => {
        it('names the entry field and its placeholder from the contract, props still win', () => {
            const search = vi.fn().mockResolvedValue([]);
            const Host = (extra: Record<string, unknown>) =>
                defineComponent({
                    setup() {
                        provideUiLabels({
                            entryLabel: 'Eintrag',
                            entryPlaceholder: 'Eintrag suchen…',
                        });
                        return () => h(MorphSelect, { modelValue: null, types, search, ...extra });
                    },
                });
            const contract = mount(Host({}));
            const input = contract.get('[data-testid="combobox-input"]');
            expect(input.attributes('aria-label')).toBe('Eintrag');
            expect(input.attributes('placeholder')).toBe('Eintrag suchen…');
            const override = mount(Host({ entityLabel: 'Customer', entityPlaceholder: 'Who?' }));
            const named = override.get('[data-testid="combobox-input"]');
            expect(named.attributes('aria-label')).toBe('Customer');
            expect(named.attributes('placeholder')).toBe('Who?');
        });

        it('takes the type placeholder from the contract too, and the prop still wins', () => {
            const search = vi.fn().mockResolvedValue([]);
            const Host = (extra: Record<string, unknown>) =>
                defineComponent({
                    setup() {
                        provideUiLabels({ typePlaceholder: 'Typ wählen…' });
                        return () => h(MorphSelect, { modelValue: null, types, search, ...extra });
                    },
                });

            expect(mount(Host({})).get('[data-testid="morph-type"]').text()).toContain(
                'Typ wählen…',
            );
            expect(
                mount(Host({ placeholder: 'Related to…' }))
                    .get('[data-testid="morph-type"]')
                    .text(),
            ).toContain('Related to…');
        });
    });

    describe('string entry ids', () => {
        const kinds = [
            { value: 'customer', label: 'Customer' },
            { value: 'bike', label: 'Bicycle' },
        ];
        const entryInput = (wrapper: ReturnType<typeof mount>) =>
            wrapper.get('[data-testid="combobox-input"]');

        async function pickFirstEntry(wrapper: ReturnType<typeof mount>): Promise<void> {
            const input = entryInput(wrapper);
            await input.trigger('keydown', { key: 'ArrowDown' });
            await input.trigger('keydown', { key: 'Enter' });
        }

        it("keeps today's output without the new props", async () => {
            const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
            const wrapper = mountInDocument({ modelValue: null, types: kinds, search });
            await chooseType(wrapper, 'Customer');
            await pickFirstEntry(wrapper);
            expect(wrapper.emitted('update:modelValue')).toEqual([
                [null],
                [{ type: 'customer', id: 7 }],
            ]);
        });

        it('takes string entry ids', async () => {
            const search = vi.fn().mockResolvedValue([{ id: 'bike_12', label: 'Road bike' }]);
            const wrapper = mountInDocument({ modelValue: null, types: kinds, search });
            await chooseType(wrapper, 'Bicycle');
            expect(search).toHaveBeenCalledWith('bike', '');
            await pickFirstEntry(wrapper);
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([
                { type: 'bike', id: 'bike_12' },
            ]);
        });

        it('seeds a string initialOption', () => {
            const wrapper = mountInDocument({
                modelValue: { type: 'bike', id: 'bike_12' },
                types: kinds,
                search: vi.fn().mockResolvedValue([]),
                initialOption: { id: 'bike_12', label: 'Road bike' },
            });
            expect((entryInput(wrapper).element as HTMLInputElement).value).toBe('Road bike');
        });

        it("follows a parent that moves the id from 1 to '1'", async () => {
            const wrapper = mountInDocument({
                modelValue: { type: 'bike', id: 1 },
                types: kinds,
                search: vi.fn().mockResolvedValue([]),
                initialOption: { id: 1, label: 'Bench 1' },
            });
            await wrapper.setProps({
                modelValue: { type: 'bike', id: '1' },
                initialOption: { id: '1', label: 'Locker 1' },
            });
            expect(entry(wrapper).props('options')).toEqual([{ id: '1', label: 'Locker 1' }]);
        });

        it('types its emit by the entry ids it is given', () => {
            // Checked by `pnpm typecheck`. To the type checker the component is a generic
            // function, and calling it infers the id type from `search`; the calls never run.
            // The searches are declared apart, as a caller's are: an inline literal id would
            // infer its literal.
            const byNumber = async () => [{ id: 7, label: 'Marta Lindqvist' }];
            const byString = async () => [{ id: 'bike_12', label: 'Road bike' }];
            const typeOnly = (): void => {
                MorphSelect({
                    modelValue: null,
                    types: kinds,
                    search: byNumber,
                    'onUpdate:modelValue': (value) => {
                        expectTypeOf(value).toEqualTypeOf<{ type: string; id: number } | null>();
                    },
                });
                MorphSelect({
                    modelValue: null,
                    types: kinds,
                    search: byString,
                    'onUpdate:modelValue': (value) => {
                        expectTypeOf(value).toEqualTypeOf<{ type: string; id: string } | null>();
                    },
                });
            };
            expect(typeof typeOnly).toBe('function');
        });
    });
    describe('the quick-create row for the entry', () => {
        // Real time, not fake timers: a faked clock runs ahead of the events' own time stamps,
        // and Vue drops an event stamped before its listener was attached.
        async function typedEntry(wrapper: ReturnType<typeof mount>, term: string) {
            await wrapper.get('[data-testid="combobox-input"]').setValue(term);
            await new Promise((resolve) => setTimeout(resolve, 300));
            await flushPromises();
        }
        const createRow = (wrapper: ReturnType<typeof mount>) =>
            wrapper.find('[data-testid="combobox-create"]');
        const search = () => vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);

        it('offers it for every type, and reports the type with the trimmed term', async () => {
            const wrapper = mountInDocument({
                modelValue: null,
                types,
                search: search(),
                creatable: true,
            });
            await chooseType(wrapper, 'Repair job');
            await typedEntry(wrapper, '  Job 4830: wheel build ');
            expect(createRow(wrapper).text()).toContain('Create “Job 4830: wheel build”');
            const changes = wrapper.emitted('update:modelValue')!.length;
            await createRow(wrapper).trigger('click');
            expect(wrapper.emitted('create')).toEqual([
                [{ type: 'job', term: 'Job 4830: wheel build' }],
            ]);
            expect(wrapper.emitted('update:modelValue')).toHaveLength(changes);
        });

        it('offers it only for the types listed', async () => {
            const wrapper = mountInDocument({
                modelValue: null,
                types,
                search: search(),
                creatable: ['customer'],
            });
            await chooseType(wrapper, 'Repair job');
            await typedEntry(wrapper, 'Job 4830');
            expect(createRow(wrapper).exists()).toBe(false);

            await chooseType(wrapper, 'Customer');
            await typedEntry(wrapper, 'Jonas Berg');
            expect(createRow(wrapper).exists()).toBe(true);
            await wrapper.get('[data-testid="combobox-input"]').trigger('keydown', { key: 'End' });
            await wrapper
                .get('[data-testid="combobox-input"]')
                .trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('create')).toEqual([[{ type: 'customer', term: 'Jonas Berg' }]]);
        });

        it('offers nothing while no type is chosen', async () => {
            const wrapper = mountInDocument({
                modelValue: null,
                types,
                search: search(),
                creatable: true,
            });
            await typedEntry(wrapper, 'Jonas Berg');
            expect(createRow(wrapper).exists()).toBe(false);
        });

        it('offers nothing for an entry the list already holds', async () => {
            const wrapper = mountInDocument({
                modelValue: null,
                types,
                search: search(),
                creatable: true,
            });
            await chooseType(wrapper, 'Customer');
            await typedEntry(wrapper, 'marta lindqvist');
            expect(createRow(wrapper).exists()).toBe(false);
        });

        it('offers nothing for an entry the list holds with accents and a sharp s', async () => {
            const wrapper = mountInDocument({
                modelValue: null,
                types,
                search: vi.fn().mockResolvedValue([{ id: 8, label: 'Jörg Weißmann' }]),
                creatable: true,
            });
            await chooseType(wrapper, 'Customer');
            await typedEntry(wrapper, 'JORG WEISSMANN');
            expect(createRow(wrapper).exists()).toBe(false);
        });
    });

    /*
     * The markup a morph select given no `creatable` draws, recorded from the code before the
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

        it('draws both halves with no type chosen as before', () => {
            const wrapper = mountInDocument({ modelValue: null, types, search: vi.fn() });
            expect(normalised(wrapper.html({ raw: true }))).toMatchInlineSnapshot(
                `"<div class="flex gap-2"><button data-slot="select-trigger" data-size="default" class="border-muted-foreground data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive gap-1.5 rounded-lg border bg-transparent py-2 pr-2 pl-2.5 text-sm transition-colors select-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] *:data-[slot=select-value]:gap-1.5 [&amp;_svg:not([class*=size-])]:size-4 flex items-center justify-between whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 w-44" data-testid="morph-type" role="combobox" type="button" aria-expanded="false" aria-required="false" aria-autocomplete="none" dir="ltr" data-state="closed" data-placeholder=""><span style="pointer-events: none;" data-placeholder="Choose a type…" data-slot="select-value">Choose a type…</span><span aria-hidden="true" class="text-muted-foreground pointer-events-none inline-flex"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="m6 9 6 6 6-6"></path></svg></span></button><div class="flex-1"><div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input aria-label="Entry" data-testid="combobox-input" type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="false" placeholder="Find an entry…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" value=""></div></div></div></div>"`,
            );
        });

        it('draws the entry list for a typed term as before', async () => {
            vi.useFakeTimers({ shouldAdvanceTime: true });
            const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
            const wrapper = mountInDocument({ modelValue: null, types, search });
            await chooseType(wrapper, 'Customer');
            await wrapper.get('[data-testid="combobox-input"]').setValue('Jonas Berg');
            vi.advanceTimersByTime(300);
            await flushPromises();
            vi.useRealTimers();
            expect(normalised(wrapper.html({ raw: true }))).toMatchInlineSnapshot(
                `"<div class="flex gap-2"><button data-slot="select-trigger" data-size="default" class="border-muted-foreground data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive gap-1.5 rounded-lg border bg-transparent py-2 pr-2 pl-2.5 text-sm transition-colors select-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] *:data-[slot=select-value]:gap-1.5 [&amp;_svg:not([class*=size-])]:size-4 flex items-center justify-between whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 w-44" data-testid="morph-type" role="combobox" type="button" aria-expanded="false" aria-required="false" aria-autocomplete="none" dir="ltr" data-state="closed"><span style="pointer-events: none;" data-slot="select-value">Customer</span><span aria-hidden="true" class="text-muted-foreground pointer-events-none inline-flex"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="m6 9 6 6 6-6"></path></svg></span></button><div class="flex-1"><div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input aria-label="Entry" data-testid="combobox-input" type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="true" placeholder="Find an entry…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" value="Jonas Berg" aria-controls="ID0"></div><ul id="ID0" role="listbox" tabindex="-1" class="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-lg"><li id="ID1" data-slot="combobox-option" role="option" aria-selected="false" data-testid="combobox-option-7" class="cursor-pointer rounded px-2 py-1.5 text-sm">Marta Lindqvist</li></ul></div></div></div>"`,
            );
        });
    });
});

describe('MorphSelect link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<Parameters<typeof MorphSelect>[0]>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
