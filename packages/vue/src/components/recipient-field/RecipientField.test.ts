import type { Recipient, RecipientSuggestion } from '@noix-dev/brix-core';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { OPTION_CREATE_ACTIVE, OPTION_ROW_ACTIVE } from '../search-select/optionRowClasses';
import RecipientField from './RecipientField.vue';
import { RECIPIENT_DUPLICATE } from './recipientFieldClasses';

const MARA: Recipient = {
    name: 'Mara Linden',
    address: 'mara.linden@example.test',
    avatar: { initials: 'ML' },
};
const HANNAH: Recipient = {
    name: 'Hannah Voss',
    address: 'hannah.voss@example.test',
    avatar: { initials: 'HV' },
};
const TOMAS: Recipient = {
    name: 'Tomás Oyelaran',
    address: 't.oyelaran@example.test',
    avatar: { initials: 'TO' },
};
const JONAS: Recipient = {
    name: 'Jonas Brecht',
    address: 'jonas.brecht@example.test',
    avatar: { initials: 'JB' },
};
const TEAM: Recipient = {
    name: 'Workshop team',
    address: 'team@example.test',
    group: { count: 4 },
};
const CONTACTS = [MARA, HANNAH, TOMAS, JONAS, TEAM];
const isKnown = (r: Recipient) =>
    CONTACTS.some((c) => c.address.toLowerCase() === r.address.toLowerCase());
const resolve = (address: string) =>
    CONTACTS.find((c) => c.address.toLowerCase() === address.toLowerCase());

class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => {
    // jsdom has neither observer, and the tooltip's positioning layer asks for both.
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
});

function render(props: Record<string, unknown> = {}) {
    const changes: Recipient[][] = [];
    const refusals: (string | null)[] = [];
    const searches: string[] = [];
    const model = ref<Recipient[]>((props.modelValue as Recipient[]) ?? []);
    const Host = defineComponent({
        setup() {
            return () =>
                h(RecipientField, {
                    ...props,
                    modelValue: model.value,
                    'onUpdate:modelValue': (next: Recipient[]) => {
                        changes.push(next);
                        model.value = next;
                    },
                    'onRefusal-change': (message: string | null) => refusals.push(message),
                    onSearch: (term: string) => searches.push(term),
                });
        },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    const input = () => wrapper.get<HTMLInputElement>('[data-slot="recipient-field-input"]');
    return { wrapper, changes, refusals, searches, model, input };
}

async function type(wrapper: VueWrapper, text: string, key?: string, init: object = {}) {
    const input = wrapper.get<HTMLInputElement>('[data-slot="recipient-field-input"]');
    await input.setValue(text);
    if (key) await input.trigger('keydown', { key, ...init });
    await nextTick();
}

async function press(wrapper: VueWrapper, key: string, init: object = {}) {
    await wrapper.get('[data-slot="recipient-field-input"]').trigger('keydown', { key, ...init });
    await nextTick();
}

function paste(wrapper: VueWrapper, text: string) {
    const input = wrapper.get('[data-slot="recipient-field-input"]').element;
    const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
    input.dispatchEvent(event);
    return nextTick();
}

const chips = (wrapper: VueWrapper) => wrapper.findAll('[data-slot="recipient-field-chip"]');
const labelOf = (wrapper: VueWrapper, index: number) =>
    chips(wrapper)[index]!.get('[data-slot="recipient-field-chip-label"]').text();
const removeButtons = (wrapper: VueWrapper) =>
    wrapper.findAll<HTMLButtonElement>('[data-slot="recipient-field-remove"]');
const live = (wrapper: VueWrapper) => wrapper.get('[role="status"]').text();
const settle = async () => {
    await new Promise((r) => setTimeout(r, 0));
    await nextTick();
};

describe('RecipientField', () => {
    it('lands attributes on the input, aria-invalid on the box too, and class on the root', () => {
        const { wrapper, input } = render({
            id: 'to',
            class: 'my-root',
            'aria-invalid': 'true',
            'aria-describedby': 'hint',
            name: 'to',
        });
        expect(input().attributes('id')).toBe('to');
        expect(input().attributes('name')).toBe('to');
        expect(input().attributes('aria-describedby')).toBe('hint');
        expect(input().attributes('aria-invalid')).toBe('true');
        expect(wrapper.get('[data-slot="recipient-field-box"]').attributes('aria-invalid')).toBe(
            'true',
        );
        expect(wrapper.get('[data-slot="recipient-field"]').classes()).toContain('my-root');
        expect(input().classes()).not.toContain('my-root');
    });

    it('names each chip with its kind and address, and its remove button', async () => {
        const { wrapper } = render({
            modelValue: [
                HANNAH,
                { address: 'frame.supplier@example.test' },
                { address: 'jonas.brecht@example' },
                TEAM,
                TOMAS,
            ],
            isKnown,
        });
        await nextTick();
        expect(labelOf(wrapper, 0)).toBe('Hannah Voss, hannah.voss@example.test');
        expect(labelOf(wrapper, 1)).toBe('frame.supplier@example.test, not in your contacts');
        expect(labelOf(wrapper, 2)).toBe('jonas.brecht@example, not a valid address');
        expect(labelOf(wrapper, 3)).toBe('Workshop team, group, members: 4, team@example.test');
        expect(chips(wrapper).map((c) => c.attributes('data-kind'))).toEqual([
            'known',
            'unknown',
            'invalid',
            'group',
            'known',
        ]);
        const count = chips(wrapper)[3]!.get('[data-slot="recipient-field-chip-count"]');
        expect(count.text()).toBe('4');
        expect(count.attributes('aria-hidden')).toBe('true');
        expect(removeButtons(wrapper)[4]!.attributes('aria-label')).toBe(
            'Remove Tomás Oyelaran, t.oyelaran@example.test',
        );
        expect(removeButtons(wrapper)[1]!.attributes('aria-label')).toBe(
            'Remove frame.supplier@example.test',
        );
        const chipList = wrapper.get('[data-slot="recipient-field-chips"]');
        expect(document.getElementById(chipList.attributes('aria-labelledby')!)?.textContent).toBe(
            'Recipients: 5',
        );
        expect(wrapper.text()).toContain('Recipients');
    });

    it('draws a face, a group glyph, an at glyph or an alert glyph by kind', () => {
        const { wrapper } = render({
            modelValue: [
                HANNAH,
                { name: 'Pavel Idris', address: 'pavel.idris@example.test' },
                TEAM,
                { address: 'frame.supplier@example.test' },
                { address: 'jonas.brecht@example' },
            ],
            isKnown: (r: Recipient) => r.address !== 'frame.supplier@example.test',
        });
        const [hannah, pavel, team, unknown, invalid] = chips(wrapper);
        expect(hannah!.find('[data-slot="record-avatar"]').exists()).toBe(true);
        expect(hannah!.get('[data-slot="record-avatar"]').classes()).toContain('rounded-full');
        expect(pavel!.find('[data-slot="record-avatar"]').exists()).toBe(false);
        expect(pavel!.find('[data-slot="recipient-field-chip-icon"]').exists()).toBe(false);
        expect(team!.find('[data-slot="recipient-field-group-glyph"] svg').exists()).toBe(true);
        expect(unknown!.find('[data-slot="recipient-field-chip-icon"] svg').exists()).toBe(true);
        expect(invalid!.find('[data-slot="recipient-field-chip-icon"] svg').exists()).toBe(true);
    });

    it('draws nothing unknown without isKnown, and an invalid address before a group', () => {
        const { wrapper } = render({
            modelValue: [
                { address: 'frame.supplier@example.test' },
                { ...TEAM, address: 'team@x' },
            ],
        });
        expect(chips(wrapper).map((c) => c.attributes('data-kind'))).toEqual(['known', 'invalid']);
    });

    it('opens the address tooltip when a remove button takes keyboard focus', async () => {
        const { wrapper } = render({ modelValue: [MARA] });
        const button = removeButtons(wrapper)[0]!.element;
        const matches = vi.spyOn(button, 'matches').mockReturnValue(true);
        button.focus();
        await settle();
        expect(document.body.querySelector('[data-slot="tooltip"]')?.textContent ?? '').toContain(
            'mara.linden@example.test',
        );
        button.blur();
        await nextTick();
        matches.mockRestore();
    });

    it('commits on Enter, a comma and a semicolon, and types a separator inside quotes', async () => {
        const { wrapper, changes, input } = render();
        await type(wrapper, 'mara.linden@example.test', ',');
        await type(wrapper, 'spokes@example.test', ';');
        expect(changes.at(-1)!.map((r) => r.address)).toEqual([
            'mara.linden@example.test',
            'spokes@example.test',
        ]);
        const field = input().element;
        field.value = '"Brecht';
        field.setSelectionRange(7, 7);
        await input().trigger('input');
        const comma = new KeyboardEvent('keydown', { key: ',', cancelable: true });
        field.dispatchEvent(comma);
        expect(comma.defaultPrevented).toBe(false);
        // The comma the browser then types stays text: the quote is still open.
        await type(wrapper, '"Brecht,');
        expect(field.value).toBe('"Brecht,');
        expect(changes).toHaveLength(2);
        await type(wrapper, '"Brecht, Jonas" <jonas.brecht@example.test>', 'Enter');
        expect(changes.at(-1)!.at(-1)).toEqual({
            name: 'Brecht, Jonas',
            address: 'jonas.brecht@example.test',
        });
        expect(labelOf(wrapper, 2)).toBe('Brecht, Jonas, jonas.brecht@example.test');
    });

    it('refuses a text that is not an address, keeps it, and marks the box', async () => {
        const { wrapper, changes, refusals, input } = render();
        await type(wrapper, 'hannah.voss@example', 'Enter');
        expect(changes).toHaveLength(0);
        expect(input().element.value).toBe('hannah.voss@example');
        expect(refusals.at(-1)).toBe('hannah.voss@example is not a valid address.');
        expect(wrapper.get('[data-slot="recipient-field-box"]').attributes('aria-invalid')).toBe(
            'true',
        );
        await type(wrapper, 'hannah.voss@example.', undefined);
        expect(refusals.at(-1)).toBeNull();
    });

    it('refuses an unbalanced bracket and an empty pair of brackets', async () => {
        const { wrapper, changes, refusals, input } = render();
        const field = input().element;
        field.value = '<ann@example.test';
        field.setSelectionRange(17, 17);
        await input().trigger('input');
        const comma = new KeyboardEvent('keydown', { key: ',', cancelable: true });
        field.dispatchEvent(comma);
        expect(comma.defaultPrevented).toBe(false);
        // The comma stays text while the bracket is open, and the text is no address yet.
        await type(wrapper, '<ann@example.test,');
        expect(field.value).toBe('<ann@example.test,');
        expect(changes).toHaveLength(0);
        expect(refusals).toEqual([]);
        await press(wrapper, 'Enter');
        expect(changes).toHaveLength(0);
        expect(input().element.value).toBe('<ann@example.test,');
        expect(refusals.at(-1)).toBe('<ann@example.test, is not a valid address.');
        await type(wrapper, 'Ann <>', 'Enter');
        expect(changes).toHaveLength(0);
        expect(input().element.value).toBe('Ann <>');
        expect(refusals.at(-1)).toBe('Ann <> is not a valid address.');
    });

    it('keeps the refusal standing while an invalid chip remains', async () => {
        const { wrapper, refusals } = render({ modelValue: [{ address: 'jonas.brecht@example' }] });
        expect(refusals).toEqual(['jonas.brecht@example is not a valid address.']);
        await type(wrapper, 'pavel.idris@', 'Enter');
        expect(refusals.at(-1)).toBe('pavel.idris@ is not a valid address.');
        await type(wrapper, 'pavel.idris@x');
        expect(refusals.at(-1)).toBe('jonas.brecht@example is not a valid address.');
        await type(wrapper, 'pavel.idris@xy');
        expect(refusals).toHaveLength(3);
        expect(wrapper.get('[data-slot="recipient-field-box"]').attributes('aria-invalid')).toBe(
            'true',
        );
    });

    it('draws an invalid group as invalid, without its count or members', () => {
        const { wrapper } = render({ modelValue: [{ ...TEAM, address: 'team@x' }] });
        expect(chips(wrapper)[0]!.attributes('data-kind')).toBe('invalid');
        expect(chips(wrapper)[0]!.find('[data-slot="recipient-field-chip-count"]').exists()).toBe(
            false,
        );
        expect(labelOf(wrapper, 0)).toBe('Workshop team, team@x, not a valid address');
    });

    // Fails if: the message the field stands on is not on the page, is not in the input's
    // description, or draws in the note's ink; or if it hides the duplicate it came with (#310).
    describe('the refusal under the box', () => {
        const status = (wrapper: VueWrapper) =>
            wrapper.find('[data-slot="recipient-field-status"]');
        const refusal = (wrapper: VueWrapper) =>
            wrapper.find('[data-slot="recipient-field-refusal"]');

        it('draws a typed refusal until the text changes, and describes the input by it', async () => {
            const { wrapper, input } = render({ 'aria-describedby': 'hint' });
            expect(status(wrapper).exists()).toBe(false);
            await type(wrapper, 'hannah.voss@example', 'Enter');
            expect(refusal(wrapper).text()).toBe('hannah.voss@example is not a valid address.');
            expect(refusal(wrapper).classes()).toContain('text-destructive');
            expect(input().attributes('aria-describedby')).toBe(
                `hint ${status(wrapper).attributes('id')}`,
            );
            await type(wrapper, 'hannah.voss@example.');
            expect(status(wrapper).exists()).toBe(false);
            expect(input().attributes('aria-describedby')).toBe('hint');
        });

        it('draws the first invalid recipient, and a typed refusal over it while one stands', async () => {
            const { wrapper } = render({
                modelValue: [{ address: 'jonas.brecht@example' }, { address: 'mara@' }],
            });
            expect(refusal(wrapper).text()).toBe('jonas.brecht@example is not a valid address.');
            await type(wrapper, 'pavel.idris@', 'Enter');
            expect(refusal(wrapper).text()).toBe('pavel.idris@ is not a valid address.');
            await type(wrapper, 'pavel.idris@x');
            expect(refusal(wrapper).text()).toBe('jonas.brecht@example is not a valid address.');
        });

        it('draws the refusal and then the duplicate where a paste holds both', async () => {
            const { wrapper } = render({ modelValue: [HANNAH] });
            await paste(wrapper, 'hannah.voss@example.test, pavel.idris@');
            await settle();
            expect(status(wrapper).text()).toBe(
                'pavel.idris@ is not a valid address. Hannah Voss is already a recipient.',
            );
            expect(refusal(wrapper).text()).toBe('pavel.idris@ is not a valid address.');
        });

        it('draws the refusal in place of the count at max', async () => {
            const { wrapper } = render({
                modelValue: [HANNAH, { address: 'jonas.brecht@example' }],
                max: 2,
            });
            expect(status(wrapper).text()).toBe('jonas.brecht@example is not a valid address.');
        });

        it('says a typed refusal once per attempt, never as a key is typed or at mount', async () => {
            const { wrapper } = render({ modelValue: [{ address: 'jonas.brecht@example' }] });
            await settle();
            expect(live(wrapper)).toBe('');
            await type(wrapper, 'pavel.idris@', 'Enter');
            await settle();
            expect(live(wrapper)).toBe('pavel.idris@ is not a valid address.');
            const said = new MutationObserver(() => {});
            said.observe(wrapper.get('[role="status"]').element, {
                childList: true,
                characterData: true,
                subtree: true,
            });
            // The line falls back to the invalid chip's message; nothing is said for that.
            await type(wrapper, 'pavel.idris@x');
            await type(wrapper, 'pavel.idris@xy');
            await settle();
            expect(said.takeRecords()).toEqual([]);
            await press(wrapper, 'Enter');
            await settle();
            expect(live(wrapper)).toBe('pavel.idris@xy is not a valid address.');
        });

        it('says and draws the reason a commit refused with', async () => {
            const { wrapper } = render({
                commit: () => Promise.resolve('The mailbox is full.'),
            });
            await type(wrapper, 'spokes@example.test', 'Enter');
            await settle();
            expect(refusal(wrapper).text()).toBe('The mailbox is full.');
            expect(live(wrapper)).toBe(
                'Recipient spokes@example.test was not added. The mailbox is full.',
            );
        });
    });

    it('leaves an empty Enter and a chord to the form, and adds once on a held Enter', async () => {
        const { wrapper, changes } = render();
        const input = wrapper.get('[data-slot="recipient-field-input"]');
        const empty = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
        input.element.dispatchEvent(empty);
        expect(empty.defaultPrevented).toBe(false);
        await input.setValue('mara.linden@example.test');
        const chord = new KeyboardEvent('keydown', {
            key: 'Enter',
            ctrlKey: true,
            cancelable: true,
        });
        input.element.dispatchEvent(chord);
        expect(chord.defaultPrevented).toBe(false);
        await press(wrapper, 'Enter');
        await press(wrapper, 'Enter', { repeat: true });
        expect(changes).toHaveLength(1);
    });

    it('marks a duplicate, ignoring case, for 1.2 seconds and says so', async () => {
        vi.useFakeTimers();
        const { wrapper, changes, input } = render({ modelValue: [HANNAH] });
        await type(wrapper, 'HANNAH.VOSS@example.test', 'Enter');
        expect(changes).toHaveLength(0);
        expect(input().element.value).toBe('HANNAH.VOSS@example.test');
        expect(chips(wrapper)[0]!.classes()).toEqual(
            expect.arrayContaining(RECIPIENT_DUPLICATE.split(' ')),
        );
        expect(wrapper.get('[data-slot="recipient-field-status"]').text()).toBe(
            'Hannah Voss is already a recipient.',
        );
        vi.advanceTimersByTime(1200);
        await nextTick();
        expect(chips(wrapper)[0]!.classes()).not.toContain('motion-safe:ring-warning');
    });

    it('reads a pasted list into chips in order, and puts the refused part back', async () => {
        const { wrapper, model, refusals, input } = render({ isKnown, resolve });
        await paste(
            wrapper,
            'Mara Linden <mara.linden@example.test>, t.oyelaran@example.test; Hannah Voss <hannah.voss@example>, "Brecht, Jonas" <jonas.brecht@example.test>; spokes@example.test',
        );
        await settle();
        expect(model.value.map((r) => r.name ?? r.address)).toEqual([
            'Mara Linden',
            'Tomás Oyelaran',
            'Jonas Brecht',
            'spokes@example.test',
        ]);
        expect(chips(wrapper).map((c) => c.attributes('data-kind'))).toEqual([
            'known',
            'known',
            'known',
            'unknown',
        ]);
        expect(input().element.value).toBe('Hannah Voss <hannah.voss@example>');
        expect(refusals.at(-1)).toBe('hannah.voss@example is not a valid address.');
        expect(live(wrapper)).toBe('Recipients added: 4, refused: 1');
    });

    it('puts every part of a paste back when none passes', async () => {
        const { wrapper, model, refusals, input } = render();
        await paste(wrapper, 'pavel.idris@; jonas.brecht@example');
        await settle();
        expect(model.value).toEqual([]);
        expect(input().element.value).toBe('pavel.idris@, jonas.brecht@example');
        expect(refusals.at(-1)).toBe('pavel.idris@ is not a valid address.');
        expect(live(wrapper)).toBe('Recipients added: 0, refused: 2');
    });

    it('drops a duplicate inside one paste and does not count it as refused', async () => {
        const { wrapper, model, input } = render();
        await paste(wrapper, 'spokes@example.test, SPOKES@example.test, pavel.idris@');
        await settle();
        expect(model.value).toEqual([{ address: 'spokes@example.test' }]);
        expect(input().element.value).toBe('pavel.idris@');
        expect(live(wrapper)).toBe('Recipients added: 1, refused: 1');
        expect(wrapper.get('[data-slot="recipient-field-status"]').text()).toBe(
            'pavel.idris@ is not a valid address. spokes@example.test is already a recipient.',
        );
    });

    it('says a paste of duplicates only in the live region, as the status line does', async () => {
        const { wrapper, changes, input } = render({ modelValue: [HANNAH] });
        await paste(wrapper, 'HANNAH.VOSS@example.test; hannah.voss@example.test');
        await settle();
        expect(changes).toHaveLength(0);
        expect(input().element.value).toBe('');
        expect(wrapper.get('[data-slot="recipient-field-status"]').text()).toBe(
            'Hannah Voss is already a recipient.',
        );
        expect(live(wrapper)).toBe('Hannah Voss is already a recipient.');
    });

    it('reads only what max has room for from a paste, and says how many were left', async () => {
        const { wrapper, model } = render({ max: 2 });
        await paste(wrapper, 'a@example.test, b@example.test, c@example.test, d@example.test');
        await settle();
        expect(model.value).toHaveLength(2);
        expect(live(wrapper)).toBe(
            'Recipients added: 2, refused: 0. 2 more not read: the field holds at most 2.',
        );
    });

    describe('suggestions', () => {
        const suggestions: RecipientSuggestion[] = [HANNAH, TOMAS, TEAM];

        it('is a combobox only with suggestions', async () => {
            const plain = render();
            expect(plain.input().attributes('role')).toBeUndefined();
            const { wrapper, input } = render({ suggestions });
            expect(input().attributes('role')).toBe('combobox');
            expect(input().attributes('aria-autocomplete')).toBe('list');
            await type(wrapper, 'ha');
            expect(input().attributes('aria-expanded')).toBe('true');
            expect(input().attributes('aria-controls')).toBeTruthy();
            expect(input().attributes('aria-activedescendant')).toBeUndefined();
        });

        it('draws people and groups under their headings, without a recipient already there', async () => {
            const { wrapper } = render({ suggestions, modelValue: [TOMAS] });
            await type(wrapper, 'a');
            const groups = wrapper.findAll('[role="group"]');
            expect(groups.map((g) => g.get('div').text())).toEqual(['People', 'Groups']);
            const rows = wrapper.findAll('[data-slot="recipient-field-suggestion"]');
            expect(rows.map((r) => r.text())).toEqual([
                expect.stringContaining('Hannah Voss'),
                expect.stringContaining('Group · 4'),
            ]);
            expect(rows[0]!.text()).toContain('hannah.voss@example.test');
            expect(rows[1]!.find('[data-slot="recipient-field-row-group"]').exists()).toBe(true);
        });

        it('draws a heading only for a section with rows', async () => {
            const { wrapper } = render({ suggestions: [HANNAH] });
            await type(wrapper, 'h');
            expect(wrapper.findAll('[role="group"]')).toHaveLength(1);
        });

        it('moves the highlight with the arrows, Home and End, clamping, and adds on Enter', async () => {
            const { wrapper, input, changes } = render({
                suggestions: [HANNAH, { ...TOMAS, disabled: true }, JONAS, TEAM],
            });
            await type(wrapper, 'a');
            const active = () =>
                wrapper
                    .findAll('[role="option"]')
                    .findIndex((r) => r.attributes('data-active') === '');
            expect(active()).toBe(-1);
            await press(wrapper, 'ArrowUp');
            expect(active()).toBe(3);
            await press(wrapper, 'ArrowDown');
            expect(active()).toBe(3);
            await press(wrapper, 'Home');
            expect(active()).toBe(0);
            await press(wrapper, 'ArrowUp');
            expect(active()).toBe(0);
            await press(wrapper, 'ArrowDown');
            expect(active()).toBe(2);
            expect(wrapper.findAll('[role="option"]')[2]!.classes()).toEqual(
                expect.arrayContaining(OPTION_ROW_ACTIVE.split(' ')),
            );
            await press(wrapper, 'End');
            expect(active()).toBe(3);
            expect(input().attributes('aria-activedescendant')).toBe(
                wrapper.findAll('[role="option"]')[3]!.attributes('id'),
            );
            await press(wrapper, 'Enter');
            expect(changes.at(-1)).toEqual([TEAM]);
        });

        it('leaves Home and End to the caret while the list is shut', async () => {
            const { wrapper } = render({ suggestions });
            const input = wrapper.get('[data-slot="recipient-field-input"]');
            const home = new KeyboardEvent('keydown', { key: 'Home', cancelable: true });
            input.element.dispatchEvent(home);
            expect(home.defaultPrevented).toBe(false);
        });

        it('says No matches, and offers a valid new address as the last row', async () => {
            const { wrapper, changes } = render({ suggestions: [], isKnown });
            await type(wrapper, 'pavel.idris@');
            expect(wrapper.text()).toContain('No matches');
            expect(wrapper.find('[data-slot="recipient-field-create"]').exists()).toBe(false);
            expect(wrapper.get('[data-slot="recipient-field-foot"]').text()).toBe(
                '↓ picks a suggestion.',
            );
            await type(wrapper, 'spokes@example.test');
            const create = wrapper.get('[data-slot="recipient-field-create"]');
            expect(create.text()).toBe('Add spokes@example.test');
            expect(wrapper.get('[data-slot="recipient-field-foot"]').text()).toBe(
                'Enter adds "spokes@example.test" as typed; ↓ picks a suggestion.',
            );
            await press(wrapper, 'ArrowDown');
            expect(wrapper.get('[data-slot="recipient-field-create"]').classes()).toEqual(
                expect.arrayContaining(OPTION_CREATE_ACTIVE.split(' ')),
            );
            await press(wrapper, 'Enter');
            expect(changes.at(-1)).toEqual([{ address: 'spokes@example.test' }]);
            expect(chips(wrapper)[0]!.attributes('data-kind')).toBe('unknown');
        });

        it('draws only the loading line while loading', async () => {
            const { wrapper } = render({ suggestions, loading: true });
            await type(wrapper, 'ha');
            expect(wrapper.get('[data-slot="recipient-field-panel"]').text()).toBe('Loading…');
            expect(wrapper.find('[data-slot="recipient-field-foot"]').exists()).toBe(false);
        });

        it('emits search, debounced, with the text', async () => {
            vi.useFakeTimers();
            const { wrapper, searches } = render({ suggestions });
            await type(wrapper, 'ha');
            expect(searches).toEqual([]);
            vi.advanceTimersByTime(250);
            expect(searches).toEqual(['ha']);
        });

        it('emits an empty search at once when the text empties, by a key or a commit', async () => {
            vi.useFakeTimers();
            const { wrapper, searches } = render({ suggestions });
            await type(wrapper, 'ha');
            await type(wrapper, '');
            expect(searches).toEqual(['']);
            vi.advanceTimersByTime(250);
            expect(searches).toEqual(['']);
            await type(wrapper, 'spokes@example.test', 'Enter');
            expect(searches).toEqual(['', '']);
        });

        it('closes the list on Escape and leaves a closed Escape alone', async () => {
            const { wrapper } = render({ suggestions });
            await type(wrapper, 'ha');
            await press(wrapper, 'Escape');
            expect(wrapper.find('[data-slot="recipient-field-panel"]').exists()).toBe(false);
            const input = wrapper.get('[data-slot="recipient-field-input"]');
            const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
            input.element.dispatchEvent(escape);
            expect(escape.defaultPrevented).toBe(false);
        });

        it('adds the highlighted row on Tab and lets the Tab move on', async () => {
            const { wrapper, changes } = render({ suggestions });
            await type(wrapper, 'ha');
            await press(wrapper, 'ArrowDown');
            const input = wrapper.get('[data-slot="recipient-field-input"]');
            const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
            input.element.dispatchEvent(tab);
            expect(tab.defaultPrevented).toBe(false);
            expect(changes.at(-1)).toEqual([HANNAH]);
        });
    });

    it('commits a valid typed address on Tab, and leaves an invalid one with its error', async () => {
        const { wrapper, changes, refusals, input } = render();
        await type(wrapper, 'mara.linden@example.test', 'Tab');
        expect(changes.at(-1)).toEqual([{ address: 'mara.linden@example.test' }]);
        await type(wrapper, 'pavel.idris@', 'Tab');
        expect(input().element.value).toBe('pavel.idris@');
        expect(refusals.at(-1)).toBe('pavel.idris@ is not a valid address.');
    });

    it('takes everything out of use when disabled, and keeps chips without remove when read only', async () => {
        const disabled = render({ modelValue: [MARA], disabled: true });
        expect(disabled.input().attributes('disabled')).toBeDefined();
        expect(removeButtons(disabled.wrapper)).toHaveLength(0);
        expect(disabled.wrapper.get('[data-slot="recipient-field-box"]').classes()).toContain(
            'opacity-50',
        );
        const readonly = render({ modelValue: [MARA], readonly: true });
        expect(readonly.input().attributes('readonly')).toBeDefined();
        expect(removeButtons(readonly.wrapper)).toHaveLength(0);
        expect(readonly.wrapper.get('[data-slot="recipient-field-box"]').classes()).toContain(
            'border-dashed',
        );
    });

    it('counts at max, drops the placeholder and describes the input by the count', () => {
        const { wrapper, input } = render({
            modelValue: [MARA, HANNAH, TOMAS],
            max: 3,
            placeholder: 'Add recipients',
        });
        expect(input().attributes('readonly')).toBeDefined();
        expect(input().attributes('placeholder')).toBeUndefined();
        const status = wrapper.get('[data-slot="recipient-field-status"]');
        expect(status.text()).toBe('Recipients: 3 of 3');
        expect(input().attributes('aria-describedby')).toBe(status.attributes('id'));
    });

    it('waits for a slow commit with a spinner, keeps the text, and holds Enter', async () => {
        let settleCommit: () => void = () => {};
        const commit = () => new Promise<void>((done) => (settleCommit = done));
        const { wrapper, changes, input } = render({ commit });
        await type(wrapper, 'mara.linden@example.test', 'Enter');
        expect(wrapper.find('[data-slot="recipient-field-busy"]').exists()).toBe(true);
        expect(input().element.value).toBe('mara.linden@example.test');
        const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
        input().element.dispatchEvent(enter);
        expect(enter.defaultPrevented).toBe(true);
        settleCommit();
        await settle();
        expect(changes).toHaveLength(1);
        expect(wrapper.find('[data-slot="recipient-field-busy"]').exists()).toBe(false);
    });

    it('asks again for the rows of the text a refused slow commit leaves', async () => {
        const suggestions = [HANNAH];
        const commit = () => Promise.reject(new Error('The address book is offline.'));
        const typed = render({ commit, suggestions });
        await type(typed.wrapper, 'spokes@example.test', 'Enter');
        await settle();
        expect(typed.input().element.value).toBe('spokes@example.test');
        expect(typed.searches).toEqual(['spokes@example.test']);
        const pasted = render({ commit, suggestions });
        await type(pasted.wrapper, 'ha');
        await paste(pasted.wrapper, 'spokes@example.test, rims@example.test');
        await settle();
        expect(pasted.input().element.value).toBe('ha');
        expect(pasted.searches).toEqual(['ha']);
    });

    it('reports an invalid recipient in the given value at mount', () => {
        const { refusals } = render({ modelValue: [{ address: 'jonas.brecht@example' }] });
        expect(refusals).toEqual(['jonas.brecht@example is not a valid address.']);
    });

    it('moves between the input and the remove buttons, clamping at the first', async () => {
        const { wrapper, input } = render({ modelValue: [MARA, HANNAH] });
        await press(wrapper, 'ArrowLeft');
        const buttons = removeButtons(wrapper);
        expect(document.activeElement).toBe(buttons[1]!.element);
        await buttons[1]!.trigger('keydown', { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(buttons[0]!.element);
        await buttons[0]!.trigger('keydown', { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(buttons[0]!.element);
        await buttons[0]!.trigger('keydown', { key: 'ArrowRight' });
        await buttons[1]!.trigger('keydown', { key: 'ArrowRight' });
        expect(document.activeElement).toBe(input().element);
    });

    it('removes the last chip on Backspace, once per press', async () => {
        const { wrapper, model } = render({ modelValue: [MARA, HANNAH] });
        await press(wrapper, 'Backspace');
        expect(model.value).toEqual([MARA]);
        await press(wrapper, 'Backspace', { repeat: true });
        expect(model.value).toEqual([MARA]);
    });

    it('removes from a remove button by Delete and moves focus on, and announces', async () => {
        const { wrapper, model } = render({ modelValue: [MARA, HANNAH] });
        removeButtons(wrapper)[0]!.element.focus();
        await removeButtons(wrapper)[0]!.trigger('keydown', { key: 'Delete' });
        await nextTick();
        await nextTick();
        expect(model.value).toEqual([HANNAH]);
        expect(document.activeElement).toBe(removeButtons(wrapper)[0]!.element);
        await settle();
        expect(live(wrapper)).toBe('Recipient Mara Linden removed');
        await type(wrapper, 'Mara Linden <mara.linden@example.test>', 'Enter');
        await settle();
        expect(live(wrapper)).toBe('Recipient Mara Linden added');
    });
});
