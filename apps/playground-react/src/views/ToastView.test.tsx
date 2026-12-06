import { toast } from '@noix-dev/brix-core';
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

    it('declares three open states, each shows its toast and closes again', async () => {
        render(<ToastView />);
        const states = declared.current ?? [];
        expect(states.map((s) => s.name)).toEqual([
            'a success with a link',
            'an error with the fallback wording',
            'a full stack of both kinds',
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
        expect(at('toast-message')?.textContent).toBe('Something went wrong. Please try again.');
        await act(async () => {
            await states[1]!.close();
        });

        await act(async () => {
            await states[2]!.open();
        });
        expect(document.querySelectorAll('[data-toast-id]')).toHaveLength(3);
        await act(async () => {
            await states[2]!.close();
        });
        expect(at('toast-host')).toBeNull();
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
});
