import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Dialog } from '../dialog';
import { PopoverPanel } from '../popover-panel';
import { SearchField } from './SearchField';

installDomShims();

/*
 * One Escape does one thing. In a field with text it clears the field and the layer around it
 * stays open; in an empty field it is the layer's, which closes. A held Escape is one press. The
 * package's layers answer Escape from a capture-phase listener on the document, ahead of the
 * field's own React handler, which is what these cases hold the field against.
 */

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

function escapeOn(target: Element, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
        ...init,
    });
    act(() => void target.dispatchEvent(event));
    return event;
}

function keyUp(target: Element): void {
    act(
        () =>
            void target.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true })),
    );
}

const field = (): HTMLInputElement | null =>
    document.querySelector<HTMLInputElement>('[data-slot="search-field-input"]');

type Layer = 'dialog' | 'popover';

/** Every open state the layer asked for, and the field's last text. */
const state = { asked: [] as boolean[], text: '' };
const isOpen = (): boolean => !state.asked.includes(false);

function Host({ layer, start }: { layer: Layer; start: string }) {
    const [open, setOpen] = useState(true);
    const [text, setText] = useState(start);
    const change = (next: boolean): void => {
        state.asked.push(next);
        setOpen(next);
    };
    const write = (next: string): void => {
        state.text = next;
        setText(next);
    };
    const search = <SearchField value={text} onValueChange={write} label="Search parts" />;
    return layer === 'dialog' ? (
        <Dialog open={open} onOpenChange={change} title="Parts">
            {search}
        </Dialog>
    ) : (
        <PopoverPanel
            open={open}
            onOpenChange={change}
            trigger={<button type="button">Parts</button>}
            panel={search}
        />
    );
}

describe.each<Layer>(['dialog', 'popover'])('SearchField inside a %s', (layer) => {
    beforeEach(() => {
        state.asked = [];
        state.text = 'unchanged';
    });

    it('clears on the first Escape with the layer open, and closes it on the second', async () => {
        render(<Host layer={layer} start="chain" />);
        await settle();
        act(() => field()!.focus());

        escapeOn(field()!);
        await settle();
        expect(state.text).toBe('');
        expect(isOpen()).toBe(true);
        expect(field()).not.toBeNull();

        escapeOn(field()!);
        await settle();
        expect(isOpen()).toBe(false);
    });

    it('never swallows an Escape in an empty field', async () => {
        render(<Host layer={layer} start="" />);
        await settle();
        act(() => field()!.focus());
        escapeOn(field()!);
        await settle();
        expect(isOpen()).toBe(false);
    });

    it('acts once on a held Escape', async () => {
        render(<Host layer={layer} start="chain" />);
        await settle();
        act(() => field()!.focus());
        escapeOn(field()!);
        await settle();
        escapeOn(field()!, { repeat: true });
        escapeOn(field()!, { repeat: true });
        await settle();
        expect(state.text).toBe('');
        expect(isOpen()).toBe(true);

        keyUp(field()!);
        escapeOn(field()!);
        await settle();
        expect(isOpen()).toBe(false);
    });

    it('clears from the clear button with the layer open', async () => {
        render(<Host layer={layer} start="chain" />);
        await settle();
        const clear = document.querySelector<HTMLElement>('[data-slot="search-field-clear"]')!;
        act(() => clear.focus());
        escapeOn(clear);
        await settle();
        expect(state.text).toBe('');
        expect(isOpen()).toBe(true);
        expect(document.activeElement).toBe(field());
    });
});
