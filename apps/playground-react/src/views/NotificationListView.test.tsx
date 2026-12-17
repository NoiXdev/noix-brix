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

import { NotificationListView } from './NotificationListView';

installDomShims();
afterEach(cleanup);

const byTestid = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

describe('the notification list page', () => {
    it("takes the trigger's count from the server, not from the three rows it holds", async () => {
        // Reddened by: dropping `unreadCount={42}` from the block.
        render(<NotificationListView />);
        await settle();

        const trigger = byTestid('notifications-server-count')!.querySelector('button')!;
        expect(trigger.textContent).toContain('9+');
        expect(trigger.getAttribute('aria-label')).toContain('42');
    });

    it('ends the thirty-unread panel with the foot line and See all', async () => {
        // Reddened by: dropping `unreadCount={30}` or `seeAll` from the block.
        render(<NotificationListView />);
        await settle();
        fireEvent.click(byTestid('notifications-foot')!.querySelector('button')!);
        await settle();
        const foot = byTestid('notification-foot')!;
        expect(foot.textContent).toContain('Showing the latest unread: 8 of 30.');
        expect(foot.querySelector('a')!.textContent).toBe('See all');
    });

    it('renders its sections', () => {
        const { container } = render(<NotificationListView />);
        const text = container.textContent ?? '';
        expect(text).toContain('With an unread filter and its count');
        expect(text).toContain('Empty, loading, and a capped count');
        expect(text).toContain('At the end of a header');
        expect(text).toContain('Usage');
    });

    it('declares the three open states by name, and drives each open and shut', async () => {
        render(<NotificationListView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the notification list open, with rows',
            'the notification list open, empty',
            'the notification list open, loading',
        ]);
        for (const state of declared.current!) {
            await act(async () => {
                await state.open();
            });
            expect(byTestid('notification-status')).not.toBeNull();
            await act(async () => {
                await state.close();
            });
            expect(byTestid('notification-status')).toBeNull();
        }
    });

    it('shows the unread filter with its count on the chip, and the page does the filtering', async () => {
        const { container } = render(<NotificationListView />);
        fireEvent.click(container.querySelector('[data-testid="notifications-measured"] button')!);
        await settle();

        const chip = byTestid('notification-filter-unread');
        expect(chip?.getAttribute('aria-pressed')).toBe('true');
        expect(chip?.textContent).toContain('2');
        expect(document.querySelectorAll('[data-slot="notification-row"]')).toHaveLength(2);
    });

    it('marks a row read when it is opened, logs the open, and drops it from the unread filter', async () => {
        const { container } = render(<NotificationListView />);
        fireEvent.click(container.querySelector('[data-testid="notifications-measured"] button')!);
        await settle();

        fireEvent.click(byTestid('notification-open-frame')!);
        await settle();
        expect(byTestid('notifications-log')?.textContent).toBe('open frame');
        expect(document.querySelectorAll('[data-slot="notification-row"]')).toHaveLength(1);
    });

    it('reads all through the mark-all button', async () => {
        const { container } = render(<NotificationListView />);
        fireEvent.click(container.querySelector('[data-testid="notifications-measured"] button')!);
        await settle();
        fireEvent.click(byTestid('notification-read-all')!);
        await settle();
        expect(document.querySelectorAll('[data-slot="notification-row"]')).toHaveLength(0);
        expect(byTestid('notification-status')?.getAttribute('data-state')).toBe('empty');
    });
});
