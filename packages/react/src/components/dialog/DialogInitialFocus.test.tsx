import { createRef, useRef, useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Button, Dialog, DialogSurface, type DialogFocusElement } from '../../index';

installDomShims();

/**
 * `initialFocus` naming an element of the caller's: a ref object and a getter. The named places
 * (`close`, `panel`, `first-field`) are in `DialogPhone.test.tsx`; the rule for an element that is
 * missing or refuses the focus is core's (`dialogFocus.test.ts`).
 */

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const panel = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
const named = (text: string): HTMLElement =>
    [...panel().querySelectorAll('button')].find((el) => el.textContent?.trim() === text)!;

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/** A page whose dialog starts shut, as a consumer writes one. */
async function openHost({ getter = false, disabled = false } = {}) {
    const onCancel = vi.fn();
    const onScrap = vi.fn();
    function Host() {
        const [open, setOpen] = useState(false);
        const keep = useRef<HTMLButtonElement>(null);
        return (
            <>
                <button type="button" id="opener" onClick={() => setOpen(true)}>
                    Scrap job
                </button>
                <Dialog
                    open={open}
                    onOpenChange={setOpen}
                    title="Scrap job 1042?"
                    initialFocus={getter ? () => keep.current : keep}
                    footer={
                        <>
                            <Button ref={keep} disabled={disabled} onClick={onCancel}>
                                Keep it
                            </Button>
                            <Button onClick={onScrap}>Scrap</Button>
                        </>
                    }
                >
                    <input aria-label="Reason" />
                </Dialog>
            </>
        );
    }
    render(<Host />);
    const opener = document.querySelector<HTMLElement>('#opener')!;
    opener.focus();
    fireEvent.click(opener);
    await settle();
    return { onCancel, onScrap };
}

describe('Dialog: the focus on an element of the caller', () => {
    it.each([false, true])(
        'focuses a footer button by its ref (as a getter: %s)',
        async (getter) => {
            await openHost({ getter });
            expect(document.activeElement).toBe(named('Keep it'));
        },
    );

    // jsdom turns no Enter into a click, so the press is sent as the browser sends it: to the
    // element that holds the focus. What is held here is that nothing else answers the key.
    it('leaves Enter to the focused Cancel, and starts no other action', async () => {
        const { onCancel, onScrap } = await openHost();
        // `fireEvent` answers false when a handler prevented the default.
        expect(fireEvent.keyDown(document.activeElement!, { key: 'Enter' })).toBe(true);
        expect(onScrap).not.toHaveBeenCalled();
        fireEvent.click(document.activeElement!);
        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(onScrap).not.toHaveBeenCalled();
    });

    it('takes the panel when the element is disabled', async () => {
        await openHost({ disabled: true });
        expect(document.activeElement).toBe(panel());
    });
});

describe.each([
    [
        'Dialog',
        (focus: DialogFocusElement, children: ReactNode) => (
            <Dialog open title="Job" initialFocus={focus}>
                {children}
            </Dialog>
        ),
    ],
    [
        'DialogSurface',
        (focus: DialogFocusElement, children: ReactNode) => (
            <DialogSurface open label="Job" initialFocus={focus}>
                {children}
            </DialogSurface>
        ),
    ],
])('%s: every form of the element', (_, draw) => {
    async function show(
        focus: (keep: { current: HTMLButtonElement | null }) => DialogFocusElement,
    ) {
        const keep = createRef<HTMLButtonElement>();
        render(
            draw(
                focus(keep),
                <>
                    <input aria-label="Note" />
                    <button ref={keep} type="button">
                        Keep it
                    </button>
                </>,
            ),
        );
        await settle();
    }

    it('takes a ref object, and a getter', async () => {
        await show((keep) => keep);
        expect(document.activeElement).toBe(named('Keep it'));
        cleanup();
        await show((keep) => () => keep.current);
        expect(document.activeElement).toBe(named('Keep it'));
    });

    it('takes the panel for a missing element and for one outside the dialog', async () => {
        await show(() => createRef<HTMLButtonElement>());
        expect(document.activeElement).toBe(panel());
        cleanup();
        await show(() => () => null);
        expect(document.activeElement).toBe(panel());
        cleanup();
        const outside = document.createElement('button');
        document.body.append(outside);
        await show(() => () => outside);
        expect(document.activeElement).toBe(panel());
    });
});
