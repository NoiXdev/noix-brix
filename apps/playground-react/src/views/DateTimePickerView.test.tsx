import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { openButton, panel } from '../../../playground/src/lib/calendarDrive';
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

import { DateTimePickerView } from './DateTimePickerView';

installDomShims();

// No clock is faked for the page as a whole: the empty field opens on today's month, and its
// state has to work whatever month that is.
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
});

const field = (container: HTMLElement, id: string) =>
    container.querySelector<HTMLInputElement>(`input[data-testid="${id}"]`)!;

describe('the date and time picker page', () => {
    it('names a foreign zone in the box, and none when asked never to', () => {
        const { container } = render(<DateTimePickerView />);
        expect(container.textContent).toContain('The zone in the box');
        const box = (label: string) =>
            container.querySelector(`input[aria-label="${label}"]`)!.closest('[data-slot]')!;
        expect(
            box('Collection (Helsinki)').querySelector('[data-zone-part="city"]')!.textContent,
        ).toBe('Helsinki');
        expect(
            box('Collection (Helsinki, never)').querySelector('[data-zone-part="city"]'),
        ).toBeNull();
    });

    it('renders its sections and the two fields the open states look for', () => {
        const { container } = render(<DateTimePickerView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Empty, and with a moment chosen');
        for (const title of ['Time zone', 'Wall time', 'Limits', 'Empty value and default time']) {
            expect(text).toContain(title);
        }
        expect(text).toContain('Nothing chosen, and invalid');
        expect(text).toContain('A date and time among its neighbours');
        expect(text).toContain('Usage');
        for (const id of ['date-time-measured', 'date-time-unset']) {
            expect(container.querySelectorAll(`input[data-testid="${id}"]`)).toHaveLength(1);
        }
    });

    // Run on today's clock and with the clock in months no fixture date is in: the empty field
    // opens on that month, and the chosen one on its own value's month.
    it.each([
        ['today', null],
        ['March 2027', new Date(2027, 2, 15, 12)],
        ['January 2026', new Date(2026, 0, 20, 12)],
    ])(
        'declares the two open states by name, and drives each open and shut with the clock at %s',
        async (_when, now) => {
            if (now) {
                vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
                vi.setSystemTime(now);
            }
            const { container } = render(<DateTimePickerView />);
            expect(declared.current?.map((state) => state.name)).toEqual([
                'the calendar open, a day and a time chosen',
                'the calendar open, nothing chosen',
            ]);
            const before = ['date-time-measured', 'date-time-unset'].map(
                (id) => field(container, id).value,
            );
            for (const state of declared.current!) {
                await act(async () => {
                    await state.open();
                });
                expect(panel()).not.toBeNull();
                await act(async () => {
                    await state.close();
                });
                expect(panel()).toBeNull();
            }
            // Neither state commits anything: the page is as it was for the next walk.
            expect(
                ['date-time-measured', 'date-time-unset'].map((id) => field(container, id).value),
            ).toEqual(before);
            expect(before[1]).toBe('');
        },
    );

    it("finds the open panel under the layer the field's own button controls", async () => {
        render(<DateTimePickerView />);
        await act(async () => {
            await declared.current![0]!.open();
        });
        const button = openButton('date-time-measured');
        const layer = panel()!.closest('[id]');

        expect(panel()!.hasAttribute('id')).toBe(false);
        expect(layer).not.toBeNull();
        expect(button.getAttribute('aria-controls')).toBe(layer!.id);
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(openButton('date-time-unset').getAttribute('aria-expanded')).toBe('false');
        // The time list is the panel's sibling, which the drive's `inLayer` reaches.
        expect(
            panel()!.parentElement!.querySelector('[data-testid="date-time-picker-times"]'),
        ).not.toBeNull();

        await act(async () => {
            await declared.current![0]!.close();
        });
    });

    it('shows one pickup in two zones and reports a wall time', () => {
        const { container } = render(<DateTimePickerView />);
        const byLabel = (label: string) =>
            container.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
        expect(byLabel('Pickup (Berlin)').value).toBe('10.12.2026 14:30');
        expect(byLabel('Pickup (New York)').value).toBe('10.12.2026 08:30');

        const bench = byLabel('Bench slot');
        fireEvent.change(bench, { target: { value: '11.12.2026 07:15' } });
        fireEvent.blur(bench);
        expect(container.textContent).toContain('Value: 2026-12-11T07:15');
    });

    it('commits a typed moment and saves from the form', () => {
        const { container } = render(<DateTimePickerView />);
        const input = container.querySelector<HTMLInputElement>('form input')!;
        expect(input.id).not.toBe('');
        expect(container.querySelector(`label[for="${input.id}"]`)).not.toBeNull();

        fireEvent.change(input, { target: { value: '5.11.26 14:07' } });
        fireEvent.blur(input);
        expect(input.value).toBe('05.11.2026 14:07');

        fireEvent.submit(container.querySelector('form')!);
        expect(container.textContent).toContain('Last action: Saved');
    });
});
