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

import { DateRangePickerView } from './DateRangePickerView';

installDomShims();

// No clock is faked for the page as a whole: the empty field opens on today's month, and the
// second state has to work whatever month that is.
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
});

const field = (container: HTMLElement, id: string) =>
    container.querySelector<HTMLInputElement>(`input[data-testid="${id}"]`)!;

describe('the date range picker page', () => {
    it('renders its sections and the two fields the open states look for', () => {
        const { container } = render(<DateRangePickerView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Empty, and with a range');
        expect(text).toContain('Locale and wording');
        expect(text).toContain('Two steps, one end, disabled and invalid');
        expect(text).toContain('A range among its neighbours');
        expect(text).toContain('Usage');
        for (const id of ['date-range-measured', 'date-range-step']) {
            expect(container.querySelectorAll(`input[data-testid="${id}"]`)).toHaveLength(1);
        }
    });

    it('reads the worded start and shows the US range month first', () => {
        const { container } = render(<DateRangePickerView />);
        const byLabel = (label: string) =>
            container.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
        expect(byLabel('Repair jobs between').value).toBe('12/01/2026 – 12/15/2026');

        const worded = byLabel('Repair jobs, worded');
        fireEvent.change(worded, { target: { value: 'starting 05.03.2026' } });
        fireEvent.blur(worded);
        expect(container.textContent).toContain('2026-03-05 – …');
    });

    it('declares the two open states by name, and drives each open and shut', async () => {
        render(<DateRangePickerView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the calendar open, a range chosen',
            'the calendar open, the start picked and the end to come',
        ]);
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
    });

    it("finds the open panel under the layer the field's own button controls", async () => {
        render(<DateRangePickerView />);
        await act(async () => {
            await declared.current![0]!.open();
        });
        const button = openButton('date-range-measured');
        const layer = panel()!.closest('[id]');

        expect(panel()!.hasAttribute('id')).toBe(false);
        expect(layer).not.toBeNull();
        expect(button.getAttribute('aria-controls')).toBe(layer!.id);
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(openButton('date-range-step').getAttribute('aria-expanded')).toBe('false');

        await act(async () => {
            await declared.current![0]!.close();
        });
    });

    // Closing after one click commits the start; the state's close empties the field again, so
    // the page is as it was for the next walk. Run on today's clock and with the clock in months
    // no fixture date is in: the empty field opens on that month.
    it.each([
        ['today', null],
        ['March 2027', new Date(2027, 2, 15, 12)],
        ['January 2026', new Date(2026, 0, 20, 12)],
    ])('drives the second state open and shut with the clock at %s', async (_when, now) => {
        if (now) {
            vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
            vi.setSystemTime(now);
        }
        const { container } = render(<DateRangePickerView />);
        const step = declared.current![1]!;
        await act(async () => {
            await step.open();
        });
        expect(field(container, 'date-range-step').value).toMatch(/^from \d\d\.\d\d\.\d{4}$/);

        await act(async () => {
            await step.close();
        });
        expect(panel()).toBeNull();
        expect(field(container, 'date-range-step').value).toBe('');
    });

    it('keeps the disabled field locked and shows a start alone as "from"', () => {
        const { container } = render(<DateRangePickerView />);
        const locked = container.querySelector<HTMLInputElement>(
            'input[aria-label="A disabled range"]',
        )!;
        expect(locked.disabled).toBe(true);
        expect(
            container.querySelector<HTMLInputElement>(
                'input[aria-label="A range with only a start"]',
            )!.value,
        ).toBe('from 01.11.2026');
    });

    it('commits a typed range and saves from the form', () => {
        const { container } = render(<DateRangePickerView />);
        const input = container.querySelector<HTMLInputElement>('form input')!;
        expect(input.id).not.toBe('');
        expect(container.querySelector(`label[for="${input.id}"]`)).not.toBeNull();

        fireEvent.change(input, { target: { value: '1.10.26 - 31.10.26' } });
        fireEvent.blur(input);
        expect(input.value).toBe('01.10.2026 – 31.10.2026');

        fireEvent.submit(container.querySelector('form')!);
        expect(container.textContent).toContain('Last action: Saved');
    });
});
