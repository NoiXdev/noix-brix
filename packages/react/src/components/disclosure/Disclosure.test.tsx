import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Disclosure } from './Disclosure';

afterEach(cleanup);

const part = (name: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const trigger = () => part('disclosure-trigger') as HTMLButtonElement;

describe('Disclosure', () => {
    it('starts shut and opens on a press', () => {
        const { container } = render(<Disclosure summary="Parts used">Chain</Disclosure>);
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        expect(part('disclosure')!.getAttribute('data-state')).toBe('closed');
        fireEvent.click(trigger());
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        expect(container.firstElementChild!.getAttribute('data-state')).toBe('open');
        expect(trigger().getAttribute('data-state')).toBe('open');
        expect(part('disclosure-panel')?.textContent).toContain('Chain');
        fireEvent.click(trigger());
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('leaves Enter and Space to the button', () => {
        render(<Disclosure summary="Parts used">Chain</Disclosure>);
        // Enter and Space are the button's own: the browser turns each into a click. A key handler
        // of the family's own would toggle twice, so a bare keydown must change nothing.
        expect(trigger().tagName).toBe('BUTTON');
        expect(trigger().getAttribute('type')).toBe('button');
        for (const key of ['Enter', ' ']) {
            fireEvent.keyDown(trigger(), { key });
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            fireEvent.click(trigger());
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            fireEvent.click(trigger());
        }
    });

    it('starts open from defaultOpen', () => {
        render(
            <Disclosure summary="Parts used" defaultOpen>
                Chain
            </Disclosure>,
        );
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        expect(part('disclosure-panel')).not.toBeNull();
    });

    it('follows a controlled open', () => {
        const { rerender } = render(
            <Disclosure summary="Parts used" open={false} onOpenChange={() => {}}>
                Chain
            </Disclosure>,
        );
        expect(part('disclosure-panel')).toBeNull();
        rerender(
            <Disclosure summary="Parts used" open onOpenChange={() => {}}>
                Chain
            </Disclosure>,
        );
        expect(part('disclosure-panel')).not.toBeNull();
        rerender(
            <Disclosure summary="Parts used" open={false} onOpenChange={() => {}}>
                Chain
            </Disclosure>,
        );
        expect(part('disclosure-panel')).toBeNull();
    });

    it('holds the panel when open is given without onOpenChange', () => {
        // The Vue family takes `open` with no listener as a starting value; recorded.
        render(
            <Disclosure summary="Parts used" open>
                Chain
            </Disclosure>,
        );
        fireEvent.click(trigger());
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        expect(part('disclosure-panel')).not.toBeNull();
    });

    it('reports what the user asked for', () => {
        const onOpenChange = vi.fn();
        const { rerender } = render(
            <Disclosure summary="Parts used" open={false} onOpenChange={onOpenChange}>
                Chain
            </Disclosure>,
        );
        fireEvent.click(trigger());
        expect(onOpenChange).toHaveBeenCalledWith(true);
        // The caller owns the state: it did not change.
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        rerender(
            <Disclosure summary="Parts used" open onOpenChange={onOpenChange}>
                Chain
            </Disclosure>,
        );
        fireEvent.click(trigger());
        expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });

    it('names its panel only while it is open', () => {
        render(<Disclosure summary="Parts used">Chain</Disclosure>);
        expect(trigger().hasAttribute('aria-controls')).toBe(false);
        fireEvent.click(trigger());
        const panel = part('disclosure-panel')!;
        expect(panel.id).not.toBe('');
        expect(trigger().getAttribute('aria-controls')).toBe(panel.id);
    });

    it('renders no panel while shut', () => {
        render(
            <Disclosure summary="Parts used">
                <input data-testid="inside" />
            </Disclosure>,
        );
        expect(part('disclosure-panel')).toBeNull();
        expect(document.querySelector('[data-testid="inside"]')).toBeNull();
    });

    describe('returns focus to the summary when it closes around the focus', () => {
        it('when the caller closes it while an input in the panel holds focus', () => {
            const { rerender } = render(
                <Disclosure summary="Parts used" open onOpenChange={() => {}}>
                    <input data-testid="inside" />
                </Disclosure>,
            );
            document.querySelector<HTMLInputElement>('[data-testid="inside"]')!.focus();
            expect(document.activeElement?.getAttribute('data-testid')).toBe('inside');
            rerender(
                <Disclosure summary="Parts used" open={false} onOpenChange={() => {}}>
                    <input data-testid="inside" />
                </Disclosure>,
            );
            expect(document.activeElement).toBe(trigger());
        });

        it('when a button inside the panel closes it', () => {
            function Host() {
                const [open, setOpen] = useState(true);
                return (
                    <Disclosure summary="Parts used" open={open} onOpenChange={setOpen}>
                        <button type="button" data-testid="done" onClick={() => setOpen(false)}>
                            Done
                        </button>
                    </Disclosure>
                );
            }
            render(<Host />);
            const done = document.querySelector<HTMLButtonElement>('[data-testid="done"]')!;
            done.focus();
            act(() => done.click());
            expect(document.activeElement).toBe(trigger());
        });

        it('moves nothing when it closes while the focus is outside the panel', () => {
            const outside = document.createElement('input');
            document.body.append(outside);
            const { rerender } = render(
                <Disclosure summary="Parts used" open onOpenChange={() => {}}>
                    Chain
                </Disclosure>,
            );
            outside.focus();
            rerender(
                <Disclosure summary="Parts used" open={false} onOpenChange={() => {}}>
                    Chain
                </Disclosure>,
            );
            expect(document.activeElement).toBe(outside);
            outside.remove();
        });

        it('forgets an earlier re-render inside the panel', () => {
            const outside = document.createElement('input');
            document.body.append(outside);
            const { rerender } = render(
                <Disclosure summary="A" open onOpenChange={() => {}}>
                    <input data-testid="inside" />
                </Disclosure>,
            );
            document.querySelector<HTMLInputElement>('[data-testid="inside"]')!.focus();
            rerender(
                <Disclosure summary="B" open onOpenChange={() => {}}>
                    <input data-testid="inside" />
                </Disclosure>,
            );
            outside.focus();
            rerender(
                <Disclosure summary="B" open={false} onOpenChange={() => {}}>
                    <input data-testid="inside" />
                </Disclosure>,
            );
            expect(document.activeElement).toBe(outside);
            outside.remove();
        });
    });

    it('wraps the button in the heading titleAs names', () => {
        const { unmount } = render(<Disclosure summary="A" />);
        expect(part('disclosure-heading')?.tagName).toBe('DIV');
        unmount();
        render(<Disclosure summary="A" titleAs="h3" />);
        const heading = part('disclosure-heading')!;
        expect(heading.tagName).toBe('H3');
        expect(heading.contains(trigger())).toBe(true);
    });

    it('draws the end slot after the summary, and nothing without it', () => {
        const { unmount } = render(<Disclosure summary="Parts used" end={<b>3</b>} />);
        const summary = part('disclosure-summary')!;
        const end = part('disclosure-end')!;
        expect(end.textContent).toBe('3');
        expect(
            summary.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(end.className).toContain('ms-auto');
        unmount();
        render(<Disclosure summary="Parts used" end="  " />);
        expect(part('disclosure-end')).toBeNull();
    });

    it('turns the caret only when motion is allowed', () => {
        render(<Disclosure summary="A" />);
        const caret = () => part('disclosure-caret')!;
        const classes = () => caret().getAttribute('class')!.split(/\s+/);
        expect(classes()).toContain('motion-safe:transition-transform');
        expect(classes()).toContain('motion-safe:duration-150');
        expect(classes()).not.toContain('transition-transform');
        expect(classes()).toContain('-rotate-90');
        expect(caret().getAttribute('stroke-width')).toBe('2.5');
        fireEvent.click(trigger());
        expect(classes()).not.toContain('-rotate-90');
    });

    it('keeps an open panel open when disabled and ignores presses', () => {
        const onOpenChange = vi.fn();
        render(
            <Disclosure summary="A" open disabled onOpenChange={onOpenChange}>
                Chain
            </Disclosure>,
        );
        expect(trigger().disabled).toBe(true);
        fireEvent.click(trigger());
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(part('disclosure-panel')).not.toBeNull();
    });

    it('uses the focus recipe on the trigger', () => {
        render(<Disclosure summary="A" />);
        const classes = trigger().getAttribute('class')!.split(/\s+/);
        for (const c of [
            'outline-none',
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'focus-visible:ring-offset-background',
            'disabled:opacity-50',
            'disabled:cursor-not-allowed',
            'hover:bg-muted',
            'text-foreground',
        ]) {
            expect(classes).toContain(c);
        }
    });

    it('puts the caller props and className on the root', () => {
        render(<Disclosure summary="A" className="mine" data-testid="root" />);
        const root = part('disclosure')!;
        expect(root.classList).toContain('mine');
        expect(root.getAttribute('data-testid')).toBe('root');
    });

    it('takes the native title attribute on the root', () => {
        // The family has no `title` prop, so the attribute is the root's, as in the Vue family.
        render(<Disclosure summary="A" title="Parts used on this job" />);
        expect(part('disclosure')!.getAttribute('title')).toBe('Parts used on this job');
    });
});
