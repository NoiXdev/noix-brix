import { TOAST_SUCCESS_MS, toast } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { current: OpenState[] | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

import { ToastView } from './ToastView';

installDomShims();
afterEach(() => {
    cleanup();
    toast.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const at = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const buttonReading = (text: string): HTMLElement =>
    [...document.querySelectorAll<HTMLElement>('button')].find(
        (b) => b.textContent?.trim() === text,
    )!;
const press = async (el: Element) => {
    fireEvent.click(el);
    await settle();
};

describe('the toast page', () => {
    it('shows its three demo blocks and mounts one host', async () => {
        const { container } = render(<ToastView />);
        const text = container.textContent ?? '';
        expect(text).toContain('A success, with and without a link, and an error');
        expect(text).toContain('The limit, hover and staying put');
        expect(text).toContain('Over an open dialog');
        expect(at('toast-host')).toBeNull();

        await press(buttonReading('Save the note'));
        expect(document.querySelectorAll('[data-testid="toast-host"]')).toHaveLength(1);
        expect(at('toast-link')?.textContent).toBe('Open the job →');
    });

    it('raises a warning and a plain notice, each in its own kind', async () => {
        render(<ToastView />);
        await press(buttonReading('Warn about the chain'));
        await press(buttonReading('Post a notice'));
        expect(at('toast-warning')?.textContent).toContain('The chain is nearly worn');
        expect(at('toast-neutral')?.textContent).toContain('The workshop closes at six today');
        expect(at('toast-neutral')?.textContent).toContain('Jobs can be picked up until then.');
    });

    it('takes a job off the bench and puts it back', async () => {
        const { container } = render(<ToastView />);
        await press(buttonReading('Take a job off the bench'));
        await press(buttonReading('Take a job off the bench'));
        expect(container.textContent).toContain('On the bench: 1');
        // The older offer goes as the next one is made.
        expect(document.querySelectorAll('[data-testid="toast-action"]')).toHaveLength(1);

        await press(at('toast-action')!);
        expect(container.textContent).toContain('On the bench: 2');
        expect(at('toast-success')).toBeNull();
    });

    it('keeps three of four raised successes, the oldest gone', async () => {
        render(<ToastView />);
        await press(buttonReading('Raise four at once'));
        expect(document.querySelectorAll('[data-testid="toast-success"]')).toHaveLength(3);

        await press(buttonReading('Clear them all'));
        expect(at('toast-host')).toBeNull();
    });

    it('raises an error from inside the dialog without closing it', async () => {
        render(<ToastView />);
        await press(buttonReading('Edit the note'));
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();

        await press(buttonReading('Fail to save'));
        expect(at('toast-error')).not.toBeNull();

        fireEvent.pointerDown(at('toast-close')!, { button: 0, pointerType: 'mouse' });
        await press(at('toast-close')!);
        expect(at('toast-error')).toBeNull();
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    });

    it('declares its open states, each shows its toast and closes again', async () => {
        render(<ToastView />);
        const states = declared.current ?? [];
        expect(states.map((s) => s.name)).toEqual([
            'a success with a link',
            'a notice with an action',
            'an error with the fallback wording',
            'a full stack of both kinds',
            'a task with measured progress',
            'a task of unknown length',
        ]);

        await act(async () => {
            await states[0]!.open();
        });
        expect(at('toast-link')).not.toBeNull();
        await act(async () => {
            await states[0]!.close();
        });
        expect(at('toast-success')).toBeNull();

        await act(async () => {
            await states[1]!.open();
        });
        expect(at('toast-action')?.textContent).toBe('Undo');
        await act(async () => {
            await states[1]!.close();
        });
        expect(at('toast-neutral')).toBeNull();

        await act(async () => {
            await states[2]!.open();
        });
        expect(at('toast-message')?.textContent).toBe('Something went wrong. Please try again.');
        await act(async () => {
            await states[2]!.close();
        });

        await act(async () => {
            await states[3]!.open();
        });
        expect(document.querySelectorAll('[data-toast-id]')).toHaveLength(3);
        await act(async () => {
            await states[3]!.close();
        });
        expect(at('toast-host')).toBeNull();
    });

    it('declares task states that show a task toast and a progressbar, and put it away', async () => {
        render(<ToastView />);
        const states = declared.current ?? [];

        await act(async () => {
            await states[4]!.open();
        });
        expect(
            at('toast-task')?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'),
        ).toBe('40');
        expect(at('toast-message')?.textContent).toContain('48 of 120 parts');
        await act(async () => {
            await states[4]!.close();
        });
        expect(at('toast-task')).toBeNull();

        await act(async () => {
            await states[5]!.open();
        });
        const bar = at('toast-task')?.querySelector('[role="progressbar"]');
        expect(bar).not.toBeNull();
        expect(bar?.hasAttribute('aria-valuenow')).toBe(false);
        await act(async () => {
            await states[5]!.close();
        });
        expect(at('toast-task')).toBeNull();
    });

    it('moves every toast to the bar mode that is chosen', async () => {
        render(<ToastView />);
        await press(buttonReading('Save the note'));
        expect(at('toast-success')?.getAttribute('data-progress')).toBe('edge');

        await press(at('toast-bar-inline')!);
        expect(at('toast-success')?.getAttribute('data-progress')).toBe('inline');

        await press(at('toast-bar-none')!);
        expect(at('toast-success')?.getAttribute('data-progress')).toBe('none');
    });

    it('reports a measured import, then replaces the task with its outcome', async () => {
        vi.useFakeTimers({
            toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
        });
        render(<ToastView />);
        fireEvent.click(buttonReading('Import the parts list'));
        await act(async () => {
            await vi.advanceTimersByTimeAsync(260);
        });
        expect(
            at('toast-task')?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'),
        ).toBe('7');
        expect(at('toast-message')?.textContent).toContain('8 of 120 parts');

        await act(async () => {
            await vi.advanceTimersByTimeAsync(250 * 14 + 400);
        });
        expect(at('toast-task')).toBeNull();
        expect(at('toast-title')?.textContent).toBe('Parts list imported');
        expect(at('toast-message')?.textContent).toBe('120 of 120 parts');
    });

    it('raises a failing task as an error in the same place', async () => {
        vi.useFakeTimers({
            toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
        });
        render(<ToastView />);
        fireEvent.click(buttonReading('Import a bad list'));
        await act(async () => {
            await vi.advanceTimersByTimeAsync(900);
        });
        expect(at('toast-message')?.textContent).toContain('24 of 60 parts');
        await act(async () => {
            await vi.advanceTimersByTimeAsync(1200);
        });
        expect(at('toast-error')).not.toBeNull();
        expect(at('toast-message')?.textContent).toBe('Row 25 has no part number.');
    });

    it('gives a success and an error their own clocks', async () => {
        render(<ToastView />);
        await press(buttonReading('A success for 15 seconds'));
        await press(buttonReading('An error for 10 seconds'));
        // A clock draws its bar, and each fill runs for the toast's own duration: the success
        // for 15 s rather than the host's six, the error for 10 s although an error has no clock
        // of its own.
        const fill = (testid: string): HTMLElement | null | undefined =>
            at(testid)?.querySelector<HTMLElement>('[data-slot="toast-progress"] > span');
        expect(fill('toast-success')?.style.animationDuration).toBe('15000ms');
        expect(fill('toast-error')?.style.animationDuration).toBe('10000ms');
    });

    it('stops the simulated work when the page goes', async () => {
        vi.useFakeTimers({
            toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
        });
        const { unmount } = render(<ToastView />);
        fireEvent.click(buttonReading('Import the parts list'));
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('holds a success up while a state is open', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        render(<ToastView />);
        const state = (declared.current ?? [])[0]!;
        const opened = state.open();
        await act(async () => {
            await vi.advanceTimersByTimeAsync(50);
        });
        await opened;

        // No link would not matter here: the held flag is what the third state relies on.
        await act(async () => {
            await vi.advanceTimersByTimeAsync(60_000);
        });
        expect(at('toast-success')).not.toBeNull();
    });

    it('lets a success close again after the page was left with a state open', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const first = render(<ToastView />);
        const opened = (declared.current ?? [])[0]!.open();
        await act(async () => {
            await vi.advanceTimersByTimeAsync(50);
        });
        await opened;
        first.unmount();

        render(<ToastView />);
        act(() => {
            toast.success('Brake pads logged');
        });
        await act(async () => {
            await vi.advanceTimersByTimeAsync(TOAST_SUCCESS_MS + 100);
        });
        expect(at('toast-success')).toBeNull();
    });
});
