import { act, cleanup, fireEvent, render as mount } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Recipient, RecipientSuggestion } from '@noix-dev/brix-core';
import { PortalTargetProvider } from '../../portalTarget';
import { RecipientField } from './RecipientField';

/*
 * Issue 176, as `SearchSelect` has it. While the list is open a press in the control but the
 * input must not move the focus out of it, and focus that leaves the control by any means closes
 * the list. jsdom moves no focus as a mousedown's default action, so the first half is held by
 * the default being prevented (`fireEvent` returns `false` for a cancelled event).
 *
 * The cases marked "Red first" failed before the fix; the others are regression guards that held
 * then too, and pin the behaviour the fix must not break.
 */

const MARA: Recipient = { name: 'Mara Linden', address: 'mara.linden@example.test' };
const HANNAH: Recipient = { name: 'Hannah Voss', address: 'hannah.voss@example.test' };
const TOMAS: Recipient = { name: 'Tomás Oyelaran', address: 't.oyelaran@example.test' };
const TEAM: Recipient = {
    name: 'Workshop team',
    address: 'team@example.test',
    group: { count: 2 },
};
const suggestions: RecipientSuggestion[] = [HANNAH, TOMAS];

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
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const slot = (name: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

type Props = Partial<Parameters<typeof RecipientField>[0]>;

/** The field beside a plain button, so the focus has somewhere outside to go. */
function render(props: Props = {}, inPlace = false) {
    const changes: Recipient[][] = [];
    function Host() {
        const [value, setValue] = useState<Recipient[]>(props.value ?? [MARA]);
        return (
            <div>
                <RecipientField
                    suggestions={suggestions}
                    {...props}
                    value={value}
                    onValueChange={(next) => {
                        changes.push(next);
                        setValue(next);
                    }}
                />
                <button type="button" data-testid="outside">
                    Next field
                </button>
            </div>
        );
    }
    mount(
        inPlace ? (
            <PortalTargetProvider target={null}>
                <Host />
            </PortalTargetProvider>
        ) : (
            <Host />
        ),
    );
    return { changes };
}

const input = () => slot('recipient-field-input') as HTMLInputElement;
const outside = () => document.querySelector<HTMLElement>('[data-testid="outside"]')!;
const panel = () => slot('recipient-field-panel');

async function openList(text = 'ha'): Promise<void> {
    act(() => input().focus());
    fireEvent.change(input(), { target: { value: text } });
    await settle();
}

const removeButton = () => slot('recipient-field-remove') as HTMLButtonElement;
const row = () => slot('recipient-field-suggestion')!;

describe('RecipientField keeps the focus in the control', () => {
    // Red first.
    it('holds a press on the panel and the box while the list is open, never on the input', async () => {
        render();
        expect(fireEvent.mouseDown(slot('recipient-field-box')!)).toBe(true);
        await openList();

        expect(fireEvent.mouseDown(panel()!)).toBe(false);
        expect(fireEvent.mouseDown(slot('recipient-field-box')!)).toBe(false);
        expect(fireEvent.mouseDown(removeButton())).toBe(false);
        expect(fireEvent.mouseDown(input())).toBe(true);
    });

    it('removes a chip on a pointer click of its remove button, and keeps the list open', async () => {
        const { changes } = render();
        await openList();

        fireEvent.mouseDown(removeButton());
        fireEvent.click(removeButton(), { detail: 1 });
        await settle();

        expect(changes.at(-1)).toEqual([]);
        expect(panel()).not.toBeNull();
    });

    it('still takes a suggestion on a press', async () => {
        const { changes } = render();
        await openList();

        fireEvent.mouseDown(row());
        fireEvent.click(row());
        await settle();

        expect(changes.at(-1)).toEqual([MARA, HANNAH]);
    });
});

describe('RecipientField closes when the focus leaves', () => {
    // Red first.
    it('closes on a programmatic focus outside and leaves the focus there', async () => {
        render();
        await openList();
        expect(document.activeElement).toBe(input());

        act(() => outside().focus());
        await settle();

        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(outside());
    });

    // Red first.
    it('closes when the input is blurred to nothing', async () => {
        render();
        await openList();

        act(() => input().blur());
        await settle();

        expect(panel()).toBeNull();
    });

    it("stays open while the focus moves to a chip's remove button", async () => {
        render();
        await openList();

        act(() => removeButton().focus());
        await settle();

        expect(panel()).not.toBeNull();
    });

    it('stays open when a focus-out with no next target leaves the focus inside (the window blurs)', async () => {
        render();
        await openList();

        act(() => {
            input().dispatchEvent(
                new FocusEvent('focusout', { bubbles: true, relatedTarget: null }),
            );
        });
        await settle();

        expect(panel()).not.toBeNull();
        expect(document.activeElement).toBe(input());
    });

    it('commits the typed text with commitOnBlur, then closes, when the focus leaves', async () => {
        const { changes } = render({ commitOnBlur: true });
        await openList('spokes@example.test');
        expect(panel()).not.toBeNull();

        act(() => outside().focus());
        await settle();

        expect(changes.at(-1)).toEqual([MARA, { address: 'spokes@example.test' }]);
        expect(panel()).toBeNull();
    });
});

describe('RecipientField with a group chip, while the list is open', () => {
    const expand = () => slot('recipient-field-expand')!;
    const members = () => slot('recipient-field-members');

    it('closes the list as the members panel opens, and commits the typed text', async () => {
        const { changes } = render({
            value: [MARA, TEAM],
            commitOnBlur: true,
            expandGroup: () => [HANNAH, TOMAS],
        });
        await openList('spokes@example.test');
        expect(panel()).not.toBeNull();

        fireEvent.mouseDown(expand());
        fireEvent.click(expand(), { detail: 1 });
        await settle();

        expect(members()).not.toBeNull();
        expect(panel()).toBeNull();
        expect(changes.at(-1)).toEqual([MARA, TEAM, { address: 'spokes@example.test' }]);
    });

    it('keeps the list open beside the members panel under a portal target of null', async () => {
        render({ value: [MARA, TEAM], expandGroup: () => [HANNAH, TOMAS] }, true);
        await openList();

        fireEvent.mouseDown(expand());
        fireEvent.click(expand(), { detail: 1 });
        await settle();

        expect(members()).not.toBeNull();
        expect(panel()).not.toBeNull();
    });
});
