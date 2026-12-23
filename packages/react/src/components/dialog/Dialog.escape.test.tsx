import { useState } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Dialog, type DialogProps } from './Dialog';

installDomShims();

/**
 * Issue 188: a container of the application's own that closes on a `document` keydown and skips a
 * cancelled key. The engine claims Escape from the document's capture phase, ahead of any bubble
 * listener, so the React surface needs no claim of its own; this holds that it stays so, and that
 * a held Escape closes one layer.
 */

const byId = (id: string) => document.getElementById(id) as HTMLElement;
const dialogs = () => [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')];
/** The titles of the dialogs drawn now, outermost first. */
const titles = () => dialogs().map((dialog) => dialog.querySelector('h2')?.textContent);
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

function escape(from: Element, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
        ...init,
    });
    act(() => void from.dispatchEvent(event));
    return event;
}

let containerClosed = 0;
const container = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
};

afterEach(() => {
    document.removeEventListener('keydown', container);
    // A held key's hold ends on its keyup: released here, so a failed case cannot leak one.
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    cleanup();
});

type Extra = Partial<Omit<DialogProps, 'open' | 'onOpenChange' | 'children'>>;

function Harness(props: Extra) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button type="button" id="opener" onClick={() => setOpen(true)} />
            <Dialog title="Wheel truing" open={open} onOpenChange={setOpen} {...props}>
                <button type="button" id="inside">
                    Spokes
                </button>
            </Dialog>
        </>
    );
}

async function openDialog(props: Extra = {}) {
    containerClosed = 0;
    document.addEventListener('keydown', container);
    render(<Harness {...props} />);
    act(() => byId('opener').focus());
    act(() => byId('opener').click());
    await settle();
    act(() => byId('inside').focus());
}

describe('an Escape inside the open dialog, under a container that listens on the document', () => {
    it('is claimed and closes the dialog alone, with focus back on the opener', async () => {
        await openDialog();
        const event = escape(byId('inside'));
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(dialogs()).toHaveLength(0);
        expect(document.activeElement).toBe(byId('opener'));
    });

    it("runs a consumer's onEscapeKeyDown once, before the dialog closes", async () => {
        const heard: boolean[] = [];
        await openDialog({ onEscapeKeyDown: () => heard.push(dialogs().length === 1) });
        escape(byId('inside'));
        await settle();
        expect(heard).toEqual([true]);
        expect(dialogs()).toHaveLength(0);
    });

    it("keeps the dialog open, the key cancelled, when the consumer's listener vetoes", async () => {
        await openDialog({ onEscapeKeyDown: (event) => event.preventDefault() });
        const event = escape(byId('inside'));
        await settle();
        expect(titles()[0]).toBe('Wheel truing');
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
    });

    // The engine runs the dialog's own refusal before any document listener, so the key is
    // cancelled and the container under a persistent dialog stays open, as in the Vue package.
    it('keeps a persistent dialog open, and the container under it', async () => {
        await openDialog({ persistent: true });
        const event = escape(byId('inside'));
        await settle();
        expect(titles()[0]).toBe('Wheel truing');
        expect(dialogs()).toHaveLength(1);
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
    });

    it('asks before discarding, and the container stays open', async () => {
        await openDialog({ confirmDiscard: true });
        const event = escape(byId('inside'));
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(titles()[0]).toBe('Wheel truing');
        expect(dialogs()).toHaveLength(2);
    });

    it('swallows the repeats of a held Escape that closed it, until the key is up', async () => {
        await openDialog();
        escape(byId('inside'));
        await settle();
        expect(dialogs()).toHaveLength(0);
        const repeat = escape(byId('opener'), { repeat: true });
        expect(repeat.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        const fresh = escape(byId('opener'));
        expect(fresh.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });

    it('closes the innermost of two stacked dialogs only', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        function Stacked() {
            const [outer, setOuter] = useState(true);
            const [inner, setInner] = useState(false);
            return (
                <Dialog title="Job card" open={outer} onOpenChange={setOuter}>
                    <button type="button" id="more" onClick={() => setInner(true)} />
                    <Dialog title="Parts" open={inner} onOpenChange={setInner}>
                        <button type="button" id="deep">
                            Chain
                        </button>
                    </Dialog>
                </Dialog>
            );
        }
        render(<Stacked />);
        await settle();
        act(() => byId('more').focus());
        act(() => byId('more').click());
        await settle();
        act(() => byId('deep').focus());

        const event = escape(byId('deep'));
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(titles()).toEqual(['Job card']);
        expect(containerClosed).toBe(0);
        expect(document.activeElement).toBe(byId('more'));

        escape(byId('more'));
        await settle();
        expect(titles()).toEqual([]);
        expect(containerClosed).toBe(0);
    });
});
