import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states inside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { current: OpenState[] } = { current: [] };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates ?? [];
            return real.FamilyPage(props);
        },
    };
});

import { UpdateNoticeView } from './UpdateNoticeView';

afterEach(() => {
    cleanup();
});

const notice = (container: HTMLElement) => container.querySelector('[data-testid="update-notice"]');
const press = (container: HTMLElement, label: string, nth = 0) =>
    fireEvent.click(
        Array.from(container.querySelectorAll('button')).filter((b) => b.textContent === label)[
            nth
        ]!,
    );

describe('the update notice page', () => {
    it('renders its sections', () => {
        const { container } = render(<UpdateNoticeView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Shown and dismissed');
        expect(text).toContain('Over a form with unsaved input');
        expect(text).toContain('Usage');
    });

    it('takes its facts from its family', () => {
        const { container } = render(<UpdateNoticeView />);

        // Fails if: the page names a family with no generated facts, which makes `FamilyPage` throw.
        expect(container.querySelector('h1')!.textContent).toBe('Update notice');
    });

    it('draws no notice until it is asked, then shows and hides it', () => {
        const { container } = render(<UpdateNoticeView />);
        expect(notice(container)).toBeNull();

        press(container, 'Show the notice');
        expect(notice(container)).not.toBeNull();

        press(container, 'Hide it');
        expect(notice(container)).toBeNull();
    });

    it('counts a reload without reloading and dismisses on the close button', () => {
        const { container } = render(<UpdateNoticeView />);
        press(container, 'Show the notice');

        fireEvent.click(container.querySelector('[data-testid="update-reload"]')!);
        fireEvent.click(container.querySelector('[data-testid="update-reload"]')!);
        expect(container.textContent).toContain('Reload pressed 2 times');
        expect(notice(container)).not.toBeNull();

        fireEvent.click(container.querySelector('[data-testid="update-dismiss"]')!);
        expect(notice(container)).toBeNull();
    });

    it('keeps the typed note when the notice is shown', () => {
        const { container } = render(<UpdateNoticeView />);
        const input = container.querySelector<HTMLInputElement>('input[data-slot="input"]')!;
        expect(input.value).toBe('Chain waxed');
        fireEvent.change(input, { target: { value: 'Chain waxed twice' } });

        press(container, 'Show the notice');

        expect(input.value).toBe('Chain waxed twice');
    });

    it('declares the one open state the Vue page declares, and it raises the notice', async () => {
        const { container } = render(<UpdateNoticeView />);
        const states = declared.current;
        expect(states.map((state) => state.name)).toEqual(['the notice, shown']);

        // The state sets React state and then looks for the notice: the update has to be flushed
        // between the two, which an `act` around the whole call would defer until it returned.
        let opened!: void | Promise<void>;
        act(() => {
            opened = states[0]!.open();
        });
        await act(async () => {
            await opened;
        });
        expect(notice(container)).not.toBeNull();

        await act(async () => {
            await states[0]!.close();
        });
        expect(notice(container)).toBeNull();
    });

    it("starts hidden on every mount: the raised state is the page instance's own", () => {
        const first = render(<UpdateNoticeView />);
        press(first.container, 'Show the notice');
        expect(notice(first.container)).not.toBeNull();
        first.unmount();

        const second = render(<UpdateNoticeView />);

        expect(notice(second.container)).toBeNull();
    });
});
