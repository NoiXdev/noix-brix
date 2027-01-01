import { toast } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Dialog, ToastHost } from '../../index';
import type { ToastHostProps } from './ToastHost';

// The button a toast can carry (issue #349). The Vue package's suite holds the same cases by name.

installDomShims();

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    cleanup();
    toast.clear();
    // The next case's press is a new moment, not the second half of this one's.
    vi.advanceTimersByTime(1_000);
    vi.useRealTimers();
    document.body.replaceChildren();
});

const step = (run: () => unknown) => act(async () => void run());
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

/** The host beside a field, or under an open dialog that holds one; returns a way to set props. */
async function draw(props: ToastHostProps = {}, dialog = false) {
    const page = (given: ToastHostProps) => (
        <>
            <ToastHost {...given} />
            {dialog ? (
                <Dialog open title="Parts">
                    <input data-testid="inside" aria-label="Part" />
                </Dialog>
            ) : (
                <input data-testid="field" aria-label="Note" />
            )}
        </>
    );
    const view = render(page(props));
    await wait(0);
    return async (next: ToastHostProps) => {
        view.rerender(page(next));
        await wait(0);
    };
}

const at = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const bar = () => at('toast-success');
const hint = () => document.querySelector('[data-slot="toast-action-hint"]')?.textContent;
const undo = (onPress: () => unknown = () => {}) => ({ action: { label: 'Undo', onPress } });

async function press(key = 'F8'): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    await step(() => document.activeElement!.dispatchEvent(event));
    return event;
}

describe('ToastHost, a toast with an action', () => {
    it('draws one button, and no link beside it', async () => {
        await draw();
        await step(() => toast.success('Job archived', { to: '/jobs' }, undo()));
        expect(at('toast-action')!.textContent).toBe('Undo');
        expect(at('toast-link')).toBeNull();
        expect(hint()).toBe('Undo: press F8.');
        await step(() => toast.success('Job saved', { to: '/jobs' }));
        expect(document.querySelectorAll('[data-testid="toast-action"]')).toHaveLength(1);
        expect(at('toast-link')).not.toBeNull();
    });

    it('runs the command and closes', async () => {
        const run = vi.fn();
        await draw();
        await step(() => toast.success('Job archived', null, undo(run)));
        await step(() => at('toast-action')!.click());
        expect(run).toHaveBeenCalledTimes(1);
        expect(bar()).toBeNull();
    });

    it('closes after ten seconds, whatever the host says', async () => {
        await draw({ duration: 2_000 });
        await step(() => toast.success('Job archived', null, undo()));
        await wait(9_900);
        expect(bar()).not.toBeNull();
        await wait(200);
        expect(bar()).toBeNull();
    });

    it('is busy and holds its clock while the command runs, and goes on when it fails', async () => {
        let fail = () => {};
        const run = vi.fn(() => new Promise((_, reject) => (fail = () => reject(new Error('no')))));
        await draw();
        await step(() => toast.success('Job archived', null, undo(run)));
        await wait(4_000);
        await step(() => at('toast-action')!.click());
        expect(at('toast-action')!.getAttribute('aria-busy')).toBe('true');
        expect(bar()!.hasAttribute('data-paused')).toBe(true);
        await step(() => at('toast-action')!.click());
        expect(run).toHaveBeenCalledTimes(1);
        await wait(30_000);
        expect(bar()).not.toBeNull();

        await step(() => fail());
        expect(at('toast-action')!.hasAttribute('aria-busy')).toBe(false);
        await wait(5_900);
        expect(bar()).not.toBeNull();
        await wait(200);
        expect(bar()).toBeNull();
    });

    it('goes to the newest button with F8 and back, and holds the clock there', async () => {
        await draw();
        await step(() => at('field')!.focus());
        await step(() => toast.success('First', null, undo()));
        await step(() => toast.neutral('Second', undo()));
        expect((await press()).defaultPrevented).toBe(true);
        expect(at('toast-neutral')!.contains(document.activeElement)).toBe(true);
        expect(at('toast-neutral')!.hasAttribute('data-paused')).toBe(true);
        await press();
        expect(document.activeElement).toBe(at('field'));
        expect(at('toast-neutral')!.hasAttribute('data-paused')).toBe(false);
    });

    it('gives the focus back when the toast goes', async () => {
        await draw();
        await step(() => at('field')!.focus());
        await step(() => toast.success('Job archived', null, undo()));
        await press();
        await step(() => at('toast-action')!.click());
        expect(document.activeElement).toBe(at('field'));

        await wait(1_000);
        let id = 0;
        await step(() => (id = toast.success('Job archived', null, undo())));
        await press();
        await step(() => toast.dismiss(id));
        expect(document.activeElement).toBe(at('field'));
    });

    it('takes another key, or none and says so', async () => {
        const key = await draw({ actionKey: 'F9' });
        await step(() => at('field')!.focus());
        await step(() => toast.success('Job archived', null, undo()));
        expect(hint()).toBe('Undo: press F9.');
        expect((await press()).defaultPrevented).toBe(false);
        await key({ actionKey: null });
        expect(hint()).toBe('Undo available.');
        expect((await press('F9')).defaultPrevented).toBe(false);
    });

    it('leaves the key alone without an action', async () => {
        await draw();
        await step(() => toast.success('Job saved'));
        expect((await press()).defaultPrevented).toBe(false);
        expect(hint()).toBeUndefined();
    });

    it('is reached from inside a modal dialog and goes back into it', async () => {
        await draw({}, true);
        await wait(50);
        await step(() => at('inside')!.focus());
        expect(document.activeElement).toBe(at('inside'));
        await step(() => toast.success('Part removed', null, undo()));
        await press();
        await wait(50);
        expect(document.activeElement).toBe(at('toast-action'));
        await step(() => at('toast-action')!.click());
        await wait(50);
        expect(document.activeElement).toBe(at('inside'));
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    });
});
