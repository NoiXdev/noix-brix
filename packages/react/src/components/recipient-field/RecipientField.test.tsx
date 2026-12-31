import type { Recipient, RecipientSuggestion } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render as mount } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPTION_CREATE_ACTIVE, OPTION_ROW_ACTIVE } from '../search-select/optionRowClasses';
import { RecipientField } from './RecipientField';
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

beforeEach(() => {
    // jsdom has neither observer, and the tooltip's positioning layer asks for both.
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

const wait = (ms = 0) => act(() => new Promise<void>((done) => setTimeout(done, ms)));

type Props = Partial<Parameters<typeof RecipientField>[0]>;

function render(props: Props = {}) {
    const changes: Recipient[][] = [];
    const refusals: (string | null)[] = [];
    const searches: string[] = [];
    const model: { value: Recipient[] } = { value: props.value ?? [] };
    function Host() {
        const [value, setValue] = useState<Recipient[]>(props.value ?? []);
        return (
            <RecipientField
                {...props}
                value={value}
                onValueChange={(next) => {
                    changes.push(next);
                    model.value = next;
                    setValue(next);
                }}
                onRefusalChange={(message) => refusals.push(message)}
                onSearch={(term) => searches.push(term)}
            />
        );
    }
    const result = mount(<Host />);
    const q = <E extends Element = HTMLElement>(selector: string) =>
        result.container.querySelector<E>(selector);
    const qa = <E extends Element = HTMLElement>(selector: string) =>
        Array.from(result.container.querySelectorAll<E>(selector));
    const input = () => q<HTMLInputElement>('[data-slot="recipient-field-input"]')!;
    const type = (text: string, key?: string, init: object = {}) => {
        fireEvent.change(input(), { target: { value: text } });
        if (key) fireEvent.keyDown(input(), { key, ...init });
    };
    const press = (key: string, init: object = {}) => fireEvent.keyDown(input(), { key, ...init });
    const paste = (text: string) =>
        fireEvent.paste(input(), { clipboardData: { getData: () => text } });
    const chips = () => qa('[data-slot="recipient-field-chip"]');
    const labelOf = (index: number) =>
        chips()[index]!.querySelector('[data-slot="recipient-field-chip-label"]')!.textContent;
    const removeButtons = () => qa<HTMLButtonElement>('[data-slot="recipient-field-remove"]');
    const live = () => q('[role="status"]')!.textContent;
    return {
        ...result,
        changes,
        refusals,
        searches,
        model,
        q,
        qa,
        input,
        type,
        press,
        paste,
        chips,
        labelOf,
        removeButtons,
        live,
    };
}

describe('RecipientField', () => {
    it('lands DOM props on the input, aria-invalid on the box too, and className on the root', () => {
        const { q, input } = render({
            id: 'to',
            className: 'my-root',
            'aria-invalid': 'true',
            'aria-describedby': 'hint',
            name: 'to',
        });
        expect(input().id).toBe('to');
        expect(input().getAttribute('name')).toBe('to');
        expect(input().getAttribute('aria-describedby')).toBe('hint');
        expect(input().getAttribute('aria-invalid')).toBe('true');
        expect(q('[data-slot="recipient-field-box"]')!.getAttribute('aria-invalid')).toBe('true');
        expect(q('[data-slot="recipient-field"]')!.classList).toContain('my-root');
        expect(input().classList).not.toContain('my-root');
    });

    it('names each chip with its kind and address, and its remove button', () => {
        const { chips, labelOf, removeButtons, q } = render({
            value: [
                HANNAH,
                { address: 'frame.supplier@example.test' },
                { address: 'jonas.brecht@example' },
                TEAM,
                TOMAS,
            ],
            isKnown,
        });
        expect(labelOf(0)).toBe('Hannah Voss, hannah.voss@example.test');
        expect(labelOf(1)).toBe('frame.supplier@example.test, not in your contacts');
        expect(labelOf(2)).toBe('jonas.brecht@example, not a valid address');
        expect(labelOf(3)).toBe('Workshop team, group, members: 4, team@example.test');
        expect(chips().map((c) => c.dataset.kind)).toEqual([
            'known',
            'unknown',
            'invalid',
            'group',
            'known',
        ]);
        const count = chips()[3]!.querySelector('[data-slot="recipient-field-chip-count"]')!;
        expect(count.textContent).toBe('4');
        expect(count.getAttribute('aria-hidden')).toBe('true');
        expect(removeButtons()[4]!.getAttribute('aria-label')).toBe(
            'Remove Tomás Oyelaran, t.oyelaran@example.test',
        );
        expect(removeButtons()[1]!.getAttribute('aria-label')).toBe(
            'Remove frame.supplier@example.test',
        );
        const list = q('[data-slot="recipient-field-chips"]')!;
        expect(document.getElementById(list.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Recipients: 5',
        );
    });

    it('draws a face, a group glyph, an at glyph or an alert glyph by kind', () => {
        const { chips } = render({
            value: [
                HANNAH,
                { name: 'Pavel Idris', address: 'pavel.idris@example.test' },
                TEAM,
                { address: 'frame.supplier@example.test' },
                { address: 'jonas.brecht@example' },
            ],
            isKnown: (r: Recipient) => r.address !== 'frame.supplier@example.test',
        });
        const [hannah, pavel, team, unknown, invalid] = chips();
        const face = hannah!.querySelector('[data-slot="record-avatar"]');
        expect(face).not.toBeNull();
        expect(face!.classList).toContain('rounded-full');
        expect(face!.getAttribute('aria-hidden')).toBe('true');
        expect(pavel!.querySelector('[data-slot="record-avatar"]')).toBeNull();
        expect(pavel!.querySelector('[data-slot="recipient-field-chip-icon"]')).toBeNull();
        expect(team!.querySelector('[data-slot="recipient-field-group-glyph"] svg')).not.toBeNull();
        expect(
            unknown!.querySelector('[data-slot="recipient-field-chip-icon"] svg'),
        ).not.toBeNull();
        expect(
            invalid!.querySelector('[data-slot="recipient-field-chip-icon"] svg'),
        ).not.toBeNull();
    });

    it('draws nothing unknown without isKnown, and an invalid address before a group', () => {
        const { chips } = render({
            value: [{ address: 'frame.supplier@example.test' }, { ...TEAM, address: 'team@x' }],
        });
        expect(chips().map((c) => c.dataset.kind)).toEqual(['known', 'invalid']);
    });

    it('opens the address tooltip when a remove button takes keyboard focus', async () => {
        const { removeButtons } = render({ value: [MARA] });
        const button = removeButtons()[0]!;
        const matches = vi.spyOn(button, 'matches').mockReturnValue(true);
        act(() => button.focus());
        await wait();
        expect(document.body.querySelector('[data-slot="tooltip"]')?.textContent ?? '').toContain(
            'mara.linden@example.test',
        );
        act(() => button.blur());
        matches.mockRestore();
    });

    it('commits on Enter, a comma and a semicolon, and types a separator inside quotes', () => {
        const { type, changes, input, labelOf } = render();
        type('mara.linden@example.test', ',');
        type('spokes@example.test', ';');
        expect(changes.at(-1)!.map((r) => r.address)).toEqual([
            'mara.linden@example.test',
            'spokes@example.test',
        ]);
        fireEvent.change(input(), { target: { value: '"Brecht' } });
        input().setSelectionRange(7, 7);
        const comma = fireEvent.keyDown(input(), { key: ',' });
        expect(comma).toBe(true);
        // The comma the browser then types stays text: the quote is still open.
        type('"Brecht,');
        expect(input().value).toBe('"Brecht,');
        expect(changes).toHaveLength(2);
        type('"Brecht, Jonas" <jonas.brecht@example.test>', 'Enter');
        expect(changes.at(-1)!.at(-1)).toEqual({
            name: 'Brecht, Jonas',
            address: 'jonas.brecht@example.test',
        });
        expect(labelOf(2)).toBe('Brecht, Jonas, jonas.brecht@example.test');
    });

    it('refuses a text that is not an address, keeps it, and marks the box', () => {
        const { type, changes, refusals, input, q } = render();
        type('hannah.voss@example', 'Enter');
        expect(changes).toHaveLength(0);
        expect(input().value).toBe('hannah.voss@example');
        expect(refusals.at(-1)).toBe('hannah.voss@example is not a valid address.');
        expect(q('[data-slot="recipient-field-box"]')!.getAttribute('aria-invalid')).toBe('true');
        type('hannah.voss@example.');
        expect(refusals.at(-1)).toBeNull();
    });

    it('refuses an unbalanced bracket and an empty pair of brackets', () => {
        const { type, changes, refusals, input } = render();
        fireEvent.change(input(), { target: { value: '<ann@example.test' } });
        input().setSelectionRange(17, 17);
        expect(fireEvent.keyDown(input(), { key: ',' })).toBe(true);
        // The comma stays text while the bracket is open, and the text is no address yet.
        type('<ann@example.test,');
        expect(input().value).toBe('<ann@example.test,');
        expect(changes).toHaveLength(0);
        expect(refusals).toEqual([]);
        type('<ann@example.test,', 'Enter');
        expect(changes).toHaveLength(0);
        expect(input().value).toBe('<ann@example.test,');
        expect(refusals.at(-1)).toBe('<ann@example.test, is not a valid address.');
        type('Ann <>', 'Enter');
        expect(changes).toHaveLength(0);
        expect(input().value).toBe('Ann <>');
        expect(refusals.at(-1)).toBe('Ann <> is not a valid address.');
    });

    it('keeps the refusal standing while an invalid chip remains', () => {
        const { type, refusals, q } = render({ value: [{ address: 'jonas.brecht@example' }] });
        expect(refusals).toEqual(['jonas.brecht@example is not a valid address.']);
        type('pavel.idris@', 'Enter');
        expect(refusals.at(-1)).toBe('pavel.idris@ is not a valid address.');
        type('pavel.idris@x');
        expect(refusals.at(-1)).toBe('jonas.brecht@example is not a valid address.');
        type('pavel.idris@xy');
        expect(refusals).toHaveLength(3);
        expect(q('[data-slot="recipient-field-box"]')!.getAttribute('aria-invalid')).toBe('true');
    });

    it('draws an invalid group as invalid, without its count or members', () => {
        const { chips, labelOf } = render({ value: [{ ...TEAM, address: 'team@x' }] });
        expect(chips()[0]!.dataset.kind).toBe('invalid');
        expect(chips()[0]!.querySelector('[data-slot="recipient-field-chip-count"]')).toBeNull();
        expect(labelOf(0)).toBe('Workshop team, team@x, not a valid address');
    });

    // Fails if: the message the field stands on is not on the page, is not in the input's
    // description, or draws in the note's ink; or if it hides the duplicate it came with (#310).
    describe('the refusal under the box', () => {
        const STATUS = '[data-slot="recipient-field-status"]';
        const REFUSAL = '[data-slot="recipient-field-refusal"]';

        it('draws a typed refusal until the text changes, and describes the input by it', () => {
            const { q, type, input } = render({ 'aria-describedby': 'hint' });
            expect(q(STATUS)).toBeNull();
            type('hannah.voss@example', 'Enter');
            expect(q(REFUSAL)!.textContent).toBe('hannah.voss@example is not a valid address.');
            expect(q(REFUSAL)!.classList).toContain('text-destructive');
            expect(input().getAttribute('aria-describedby')).toBe(`hint ${q(STATUS)!.id}`);
            type('hannah.voss@example.');
            expect(q(STATUS)).toBeNull();
            expect(input().getAttribute('aria-describedby')).toBe('hint');
        });

        it('draws the first invalid recipient, and a typed refusal over it while one stands', () => {
            const { q, type } = render({
                value: [{ address: 'jonas.brecht@example' }, { address: 'mara@' }],
            });
            expect(q(REFUSAL)!.textContent).toBe('jonas.brecht@example is not a valid address.');
            type('pavel.idris@', 'Enter');
            expect(q(REFUSAL)!.textContent).toBe('pavel.idris@ is not a valid address.');
            type('pavel.idris@x');
            expect(q(REFUSAL)!.textContent).toBe('jonas.brecht@example is not a valid address.');
        });

        it('draws the refusal and then the duplicate where a paste holds both', () => {
            const { q, paste } = render({ value: [HANNAH] });
            paste('hannah.voss@example.test, pavel.idris@');
            expect(q(STATUS)!.textContent).toBe(
                'pavel.idris@ is not a valid address. Hannah Voss is already a recipient.',
            );
            expect(q(REFUSAL)!.textContent).toBe('pavel.idris@ is not a valid address.');
        });

        it('draws the refusal in place of the count at max', () => {
            const { q } = render({ value: [HANNAH, { address: 'jonas.brecht@example' }], max: 2 });
            expect(q(STATUS)!.textContent).toBe('jonas.brecht@example is not a valid address.');
        });

        it('says a typed refusal once per attempt, never as a key is typed or at mount', async () => {
            const { q, type, press, live } = render({
                value: [{ address: 'jonas.brecht@example' }],
            });
            await wait();
            expect(live()).toBe('');
            type('pavel.idris@', 'Enter');
            await wait();
            expect(live()).toBe('pavel.idris@ is not a valid address.');
            const said = new MutationObserver(() => {});
            said.observe(q('[role="status"]')!, {
                childList: true,
                characterData: true,
                subtree: true,
            });
            // The line falls back to the invalid chip's message; nothing is said for that.
            type('pavel.idris@x');
            type('pavel.idris@xy');
            await wait();
            expect(said.takeRecords()).toEqual([]);
            press('Enter');
            await wait();
            expect(live()).toBe('pavel.idris@xy is not a valid address.');
        });

        it('says and draws the reason a commit refused with', async () => {
            const { q, type, live } = render({
                commit: () => Promise.resolve('The mailbox is full.'),
            });
            type('spokes@example.test', 'Enter');
            await wait();
            await wait();
            expect(q(REFUSAL)!.textContent).toBe('The mailbox is full.');
            expect(live()).toBe(
                'Recipient spokes@example.test was not added. The mailbox is full.',
            );
        });
    });

    it('leaves an empty Enter and a chord to the form, and adds once on a held Enter', () => {
        const { type, press, changes } = render();
        expect(press('Enter')).toBe(true);
        type('mara.linden@example.test');
        expect(press('Enter', { ctrlKey: true })).toBe(true);
        press('Enter');
        press('Enter', { repeat: true });
        expect(changes).toHaveLength(1);
    });

    it('marks a duplicate, ignoring case, for 1.2 seconds and says so', () => {
        vi.useFakeTimers();
        const { type, changes, input, chips, q } = render({ value: [HANNAH] });
        type('HANNAH.VOSS@example.test', 'Enter');
        expect(changes).toHaveLength(0);
        expect(input().value).toBe('HANNAH.VOSS@example.test');
        for (const name of RECIPIENT_DUPLICATE.split(' '))
            expect(chips()[0]!.classList).toContain(name);
        expect(q('[data-slot="recipient-field-status"]')!.textContent).toBe(
            'Hannah Voss is already a recipient.',
        );
        act(() => vi.advanceTimersByTime(1200));
        expect(chips()[0]!.classList).not.toContain('motion-safe:ring-warning');
    });

    it('reads a pasted list into chips in order, and puts the refused part back', async () => {
        const { paste, model, refusals, input, chips, live } = render({ isKnown, resolve });
        paste(
            'Mara Linden <mara.linden@example.test>, t.oyelaran@example.test; Hannah Voss <hannah.voss@example>, "Brecht, Jonas" <jonas.brecht@example.test>; spokes@example.test',
        );
        await wait();
        expect(model.value.map((r) => r.name ?? r.address)).toEqual([
            'Mara Linden',
            'Tomás Oyelaran',
            'Jonas Brecht',
            'spokes@example.test',
        ]);
        expect(chips().map((c) => c.dataset.kind)).toEqual(['known', 'known', 'known', 'unknown']);
        expect(input().value).toBe('Hannah Voss <hannah.voss@example>');
        expect(refusals.at(-1)).toBe('hannah.voss@example is not a valid address.');
        expect(live()).toBe('Recipients added: 4, refused: 1');
    });

    it('puts every part of a paste back when none passes', async () => {
        const { paste, model, refusals, input, live } = render();
        paste('pavel.idris@; jonas.brecht@example');
        await wait();
        expect(model.value).toEqual([]);
        expect(input().value).toBe('pavel.idris@, jonas.brecht@example');
        expect(refusals.at(-1)).toBe('pavel.idris@ is not a valid address.');
        expect(live()).toBe('Recipients added: 0, refused: 2');
    });

    it('drops a duplicate inside one paste and does not count it as refused', async () => {
        const { paste, model, input, live, q } = render();
        paste('spokes@example.test, SPOKES@example.test, pavel.idris@');
        await wait();
        expect(model.value).toEqual([{ address: 'spokes@example.test' }]);
        expect(input().value).toBe('pavel.idris@');
        expect(live()).toBe('Recipients added: 1, refused: 1');
        expect(q('[data-slot="recipient-field-status"]')!.textContent).toBe(
            'pavel.idris@ is not a valid address. spokes@example.test is already a recipient.',
        );
    });

    it('says a paste of duplicates only in the live region, as the status line does', async () => {
        const { paste, changes, input, live, q } = render({ value: [HANNAH] });
        paste('HANNAH.VOSS@example.test; hannah.voss@example.test');
        await wait();
        expect(changes).toHaveLength(0);
        expect(input().value).toBe('');
        expect(q('[data-slot="recipient-field-status"]')!.textContent).toBe(
            'Hannah Voss is already a recipient.',
        );
        expect(live()).toBe('Hannah Voss is already a recipient.');
    });

    it('reads only what max has room for from a paste, and says how many were left', async () => {
        const { paste, model, live } = render({ max: 2 });
        paste('a@example.test, b@example.test, c@example.test, d@example.test');
        await wait();
        expect(model.value).toHaveLength(2);
        expect(live()).toBe(
            'Recipients added: 2, refused: 0. 2 more not read: the field holds at most 2.',
        );
    });

    describe('suggestions', () => {
        const suggestions: RecipientSuggestion[] = [HANNAH, TOMAS, TEAM];

        it('is a combobox only with suggestions', () => {
            const plain = render();
            expect(plain.input().getAttribute('role')).toBeNull();
            cleanup();
            const { type, input } = render({ suggestions });
            expect(input().getAttribute('role')).toBe('combobox');
            expect(input().getAttribute('aria-autocomplete')).toBe('list');
            type('ha');
            expect(input().getAttribute('aria-expanded')).toBe('true');
            expect(input().getAttribute('aria-controls')).toBeTruthy();
            expect(input().getAttribute('aria-activedescendant')).toBeNull();
        });

        it('draws people and groups under their headings, without a recipient already there', () => {
            const { type, qa } = render({ suggestions, value: [TOMAS] });
            type('a');
            const groups = qa('[role="group"]');
            expect(groups.map((g) => g.querySelector('div')!.textContent)).toEqual([
                'People',
                'Groups',
            ]);
            const rows = qa('[data-slot="recipient-field-suggestion"]');
            expect(rows).toHaveLength(2);
            expect(rows[0]!.textContent).toContain('Hannah Voss');
            expect(rows[0]!.textContent).toContain('hannah.voss@example.test');
            expect(rows[1]!.textContent).toContain('Group · 4');
            expect(
                rows[1]!.querySelector('[data-slot="recipient-field-row-group"]'),
            ).not.toBeNull();
        });

        it('draws a heading only for a section with rows', () => {
            const { type, qa } = render({ suggestions: [HANNAH] });
            type('h');
            expect(qa('[role="group"]')).toHaveLength(1);
        });

        it('moves the highlight with the arrows, Home and End, clamping, and adds on Enter', () => {
            const { type, press, qa, input, changes } = render({
                suggestions: [HANNAH, { ...TOMAS, disabled: true }, JONAS, TEAM],
            });
            type('a');
            const active = () =>
                qa('[role="option"]').findIndex((r) => r.getAttribute('data-active') === '');
            expect(active()).toBe(-1);
            press('ArrowUp');
            expect(active()).toBe(3);
            press('ArrowDown');
            expect(active()).toBe(3);
            press('Home');
            expect(active()).toBe(0);
            press('ArrowUp');
            expect(active()).toBe(0);
            press('ArrowDown');
            expect(active()).toBe(2);
            for (const name of OPTION_ROW_ACTIVE.split(' '))
                expect(qa('[role="option"]')[2]!.classList).toContain(name);
            press('End');
            expect(active()).toBe(3);
            expect(input().getAttribute('aria-activedescendant')).toBe(
                qa('[role="option"]')[3]!.id,
            );
            press('Enter');
            expect(changes.at(-1)).toEqual([TEAM]);
        });

        it('leaves Home and End to the caret while the list is shut', () => {
            const { press } = render({ suggestions });
            expect(press('Home')).toBe(true);
        });

        it('says No matches, and offers a valid new address as the last row', () => {
            const { type, press, q, changes, chips, container } = render({
                suggestions: [],
                isKnown,
            });
            type('pavel.idris@');
            expect(container.textContent).toContain('No matches');
            expect(q('[data-slot="recipient-field-create"]')).toBeNull();
            expect(q('[data-slot="recipient-field-foot"]')!.textContent).toBe(
                '↓ picks a suggestion.',
            );
            type('spokes@example.test');
            expect(q('[data-slot="recipient-field-create"]')!.textContent).toBe(
                'Add spokes@example.test',
            );
            expect(q('[data-slot="recipient-field-foot"]')!.textContent).toBe(
                'Enter adds "spokes@example.test" as typed; ↓ picks a suggestion.',
            );
            press('ArrowDown');
            for (const name of OPTION_CREATE_ACTIVE.split(' '))
                expect(q('[data-slot="recipient-field-create"]')!.classList).toContain(name);
            press('Enter');
            expect(changes.at(-1)).toEqual([{ address: 'spokes@example.test' }]);
            expect(chips()[0]!.dataset.kind).toBe('unknown');
        });

        it('draws only the loading line while loading', () => {
            const { type, q } = render({ suggestions, loading: true });
            type('ha');
            expect(q('[data-slot="recipient-field-panel"]')!.textContent).toBe('Loading…');
            expect(q('[data-slot="recipient-field-foot"]')).toBeNull();
        });

        it('calls onSearch, debounced, with the text', () => {
            vi.useFakeTimers();
            const { type, searches } = render({ suggestions });
            type('ha');
            expect(searches).toEqual([]);
            act(() => vi.advanceTimersByTime(250));
            expect(searches).toEqual(['ha']);
        });

        it('calls onSearch with empty text at once when the text empties, by a key or a commit', () => {
            vi.useFakeTimers();
            const { type, searches } = render({ suggestions });
            type('ha');
            type('');
            expect(searches).toEqual(['']);
            act(() => vi.advanceTimersByTime(250));
            expect(searches).toEqual(['']);
            type('spokes@example.test', 'Enter');
            expect(searches).toEqual(['', '']);
        });

        it('closes the list on Escape and leaves a closed Escape alone', () => {
            const { type, press, q } = render({ suggestions });
            type('ha');
            press('Escape');
            expect(q('[data-slot="recipient-field-panel"]')).toBeNull();
            expect(press('Escape')).toBe(true);
        });

        it('adds the highlighted row on Tab and lets the Tab move on', () => {
            const { type, press, changes } = render({ suggestions });
            type('ha');
            press('ArrowDown');
            expect(press('Tab')).toBe(true);
            expect(changes.at(-1)).toEqual([HANNAH]);
        });
    });

    it('commits a valid typed address on Tab, and leaves an invalid one with its error', () => {
        const { type, changes, refusals, input } = render();
        type('mara.linden@example.test', 'Tab');
        expect(changes.at(-1)).toEqual([{ address: 'mara.linden@example.test' }]);
        type('pavel.idris@', 'Tab');
        expect(input().value).toBe('pavel.idris@');
        expect(refusals.at(-1)).toBe('pavel.idris@ is not a valid address.');
    });

    it('takes everything out of use when disabled, and keeps chips without remove when read only', () => {
        const shut = render({ value: [MARA], disabled: true });
        expect(shut.input().disabled).toBe(true);
        expect(shut.removeButtons()).toHaveLength(0);
        expect(shut.q('[data-slot="recipient-field-box"]')!.classList).toContain('opacity-50');
        cleanup();
        const readOnly = render({ value: [MARA], readonly: true });
        expect(readOnly.input().readOnly).toBe(true);
        expect(readOnly.removeButtons()).toHaveLength(0);
        expect(readOnly.q('[data-slot="recipient-field-box"]')!.classList).toContain(
            'border-dashed',
        );
    });

    it('counts at max, drops the placeholder and describes the input by the count', () => {
        const { q, input } = render({
            value: [MARA, HANNAH, TOMAS],
            max: 3,
            placeholder: 'Add recipients',
        });
        expect(input().readOnly).toBe(true);
        expect(input().getAttribute('placeholder')).toBeNull();
        const status = q('[data-slot="recipient-field-status"]')!;
        expect(status.textContent).toBe('Recipients: 3 of 3');
        expect(input().getAttribute('aria-describedby')).toBe(status.id);
    });

    it('waits for a slow commit with a spinner, keeps the text, and holds Enter', async () => {
        let settleCommit: () => void = () => {};
        const commit = () => new Promise<void>((done) => (settleCommit = done));
        const { type, press, q, changes, input } = render({ commit });
        type('mara.linden@example.test', 'Enter');
        expect(q('[data-slot="recipient-field-busy"]')).not.toBeNull();
        expect(input().value).toBe('mara.linden@example.test');
        expect(press('Enter')).toBe(false);
        await act(async () => settleCommit());
        await wait();
        expect(changes).toHaveLength(1);
        expect(q('[data-slot="recipient-field-busy"]')).toBeNull();
    });

    it('asks again for the rows of the text a refused slow commit leaves', async () => {
        const suggestions = [HANNAH];
        const commit = () => Promise.reject(new Error('The address book is offline.'));
        const typed = render({ commit, suggestions });
        typed.type('spokes@example.test', 'Enter');
        await wait();
        expect(typed.input().value).toBe('spokes@example.test');
        expect(typed.searches).toEqual(['spokes@example.test']);
        cleanup();
        const pasted = render({ commit, suggestions });
        pasted.type('ha');
        pasted.paste('spokes@example.test, rims@example.test');
        await wait();
        expect(pasted.input().value).toBe('ha');
        expect(pasted.searches).toEqual(['ha']);
    });

    it('reports an invalid recipient in the given value at mount', () => {
        const { refusals } = render({ value: [{ address: 'jonas.brecht@example' }] });
        expect(refusals).toEqual(['jonas.brecht@example is not a valid address.']);
    });

    it('moves between the input and the remove buttons, clamping at the first', () => {
        const { press, removeButtons, input } = render({ value: [MARA, HANNAH] });
        press('ArrowLeft');
        const buttons = removeButtons();
        expect(document.activeElement).toBe(buttons[1]);
        fireEvent.keyDown(buttons[1]!, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(buttons[0]);
        fireEvent.keyDown(buttons[0]!, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(buttons[0]);
        fireEvent.keyDown(buttons[0]!, { key: 'ArrowRight' });
        fireEvent.keyDown(buttons[1]!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(input());
    });

    it('removes the last chip on Backspace, once per press', () => {
        const { press, model } = render({ value: [MARA, HANNAH] });
        press('Backspace');
        expect(model.value).toEqual([MARA]);
        press('Backspace', { repeat: true });
        expect(model.value).toEqual([MARA]);
    });

    it('removes from a remove button by Delete and moves focus on, and announces', async () => {
        const { removeButtons, model, live, type } = render({ value: [MARA, HANNAH] });
        act(() => removeButtons()[0]!.focus());
        fireEvent.keyDown(removeButtons()[0]!, { key: 'Delete' });
        await wait();
        expect(model.value).toEqual([HANNAH]);
        expect(document.activeElement).toBe(removeButtons()[0]);
        expect(live()).toBe('Recipient Mara Linden removed');
        type('Mara Linden <mara.linden@example.test>', 'Enter');
        await wait();
        expect(live()).toBe('Recipient Mara Linden added');
    });
});
