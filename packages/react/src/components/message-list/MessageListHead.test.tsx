import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { MessageListItem, SelectionKey } from '@noix-dev/brix-core';
import { UiLabelsProvider } from '../../labels';
import { MessageListHead, type MessageListHeadProps } from './MessageListHead';

const MESSAGES: MessageListItem[] = [
    { key: 'm1', sender: 'Mara Linden', subject: 'Chain still skipping', date: '2026-12-18' },
    { key: 'm2', sender: 'Hannah Voss', subject: 'Cargo bike collection', date: '2026-12-17' },
    { key: 'm3', sender: 'Lena Hartwig', subject: 'Tandem wheel build', date: '2026-12-16' },
];

afterEach(() => cleanup());

const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const headBox = () => $('[data-slot="checkbox"]')!;

function head(props: Partial<MessageListHeadProps> = {}) {
    const seen: { selected: SelectionKey[] } = { selected: props.selected ?? [] };
    function Root() {
        const [selected, setSelected] = useState<SelectionKey[]>(props.selected ?? []);
        seen.selected = selected;
        return (
            <MessageListHead
                messages={MESSAGES}
                {...props}
                selected={selected}
                onSelectedChange={setSelected}
            />
        );
    }
    render(<Root />);
    return seen;
}

describe('MessageListHead', () => {
    it("draws the caller's head and the box, with the list's state", () => {
        head({ head: <span data-testid="sort">Newest first</span> });
        const root = $('[data-slot="message-list-head"]')!;
        expect(root.getAttribute('data-state')).toBe('head');
        expect($('[data-testid="sort"]')).not.toBeNull();
        expect(headBox().getAttribute('aria-checked')).toBe('false');
    });

    it('checks every loaded row from the box and keeps it focused through the swap', () => {
        const seen = head({ head: <span>Newest first</span> });
        act(() => headBox().focus());
        const before = headBox();
        fireEvent.click(headBox());
        expect(seen.selected).toEqual(['m1', 'm2', 'm3']);
        expect(headBox()).toBe(before);
        expect(document.activeElement).toBe(before);
        expect($('[data-slot="message-list-head"]')!.getAttribute('data-state')).toBe('selection');
    });

    it('disables the box while loading or with no rows', () => {
        head({ loading: true });
        expect(headBox().hasAttribute('disabled')).toBe(true);
        cleanup();
        head({ messages: [] });
        expect(headBox().hasAttribute('disabled')).toBe(true);
    });

    it('counts the selection with its number bold, in the provided words', () => {
        render(
            <UiLabelsProvider labels={{ messageListSelected: '{count} ausgewählt' }}>
                <MessageListHead messages={MESSAGES} selected={['m1', 'm2']} locale="de" />
            </UiLabelsProvider>,
        );
        const bar = $('[data-slot="message-list-selection"]')!;
        expect(bar.textContent).toContain('2 ausgewählt');
        expect(bar.querySelector('.font-semibold')!.textContent).toBe('2');
    });

    it('clears from the bar and puts focus on its own box outside a list', () => {
        const seen = head({ selected: ['m2'] });
        const clear = $<HTMLButtonElement>('[aria-label="Clear the selection"]')!;
        act(() => clear.focus());
        fireEvent.click(clear);
        expect(seen.selected).toEqual([]);
        expect(document.activeElement).toBe(headBox());
    });

    it('lands class and attributes on the root', () => {
        head({ className: 'bg-card', ...{ 'data-testid': 'list-head' } });
        const root = $('[data-slot="message-list-head"]')!;
        expect(root.className).toContain('bg-card');
        expect(root.getAttribute('data-testid')).toBe('list-head');
    });
});
