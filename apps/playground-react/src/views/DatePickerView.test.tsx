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

import { DatePickerView } from './DatePickerView';

installDomShims();
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

describe('the date picker page', () => {
    it('renders its sections and the two fields the open states look for', () => {
        const { container } = render(<DatePickerView />);
        const text = container.textContent ?? '';
        expect(text).toContain('A date field, and one that ends at today');
        expect(text).toContain('Locale and format');
        expect(text).toContain('Bounds, disabled and invalid');
        expect(text).toContain('A date among its neighbours');
        expect(text).toContain('Usage');
        for (const id of ['date-picker-measured', 'date-picker-bounded']) {
            expect(container.querySelectorAll(`input[data-testid="${id}"]`)).toHaveLength(1);
        }
    });

    it('shows the same pickup in three formats', () => {
        const { container } = render(<DatePickerView />);
        const value = (label: string) =>
            container.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!.value;
        expect(value('Pickup (German)')).toBe('24.12.2026');
        expect(value('Pickup (US)')).toBe('12/24/2026');
        expect(value('Pickup (ISO)')).toBe('2026-12-24');
    });

    it('declares the two open states by name, and drives each open and shut', async () => {
        render(<DatePickerView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the calendar open, a day selected',
            'the calendar open, days outside min and max',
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

    // The drive tells a picker's panel from another's by the popover layer its open button
    // controls. Radix writes that `aria-controls` on the trigger and the id on its content, which
    // is the nearest element with an id above the panel: the panel itself carries none.
    it("finds the open panel under the layer the field's own button controls", async () => {
        render(<DatePickerView />);
        await act(async () => {
            await declared.current![0]!.open();
        });
        const button = openButton('date-picker-measured');
        const layer = panel()!.closest('[id]');

        expect(panel()!.hasAttribute('id')).toBe(false);
        expect(layer).not.toBeNull();
        expect(button.getAttribute('aria-controls')).toBe(layer!.id);
        expect(button.getAttribute('aria-expanded')).toBe('true');
        // The other field's button does not claim it.
        expect(openButton('date-picker-bounded').getAttribute('aria-expanded')).toBe('false');

        await act(async () => {
            await declared.current![0]!.close();
        });
    });

    it('strikes out the days outside the bounds in the second state', async () => {
        render(<DatePickerView />);
        await act(async () => {
            await declared.current![1]!.open();
        });
        const day = (iso: string) =>
            panel()!.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`)!;

        expect(day('2026-11-04').disabled).toBe(true);
        expect(day('2026-11-05').disabled).toBe(false);
        expect(day('2026-11-25').disabled).toBe(false);
        expect(day('2026-11-26').disabled).toBe(true);

        await act(async () => {
            await declared.current![1]!.close();
        });
    });

    it('keeps the disabled field locked and the open end switched on', () => {
        const { container } = render(<DatePickerView />);
        const locked = container.querySelector<HTMLInputElement>(
            'input[aria-label="A disabled date"]',
        )!;
        expect(locked.disabled).toBe(true);
        expect(container.querySelector('button[aria-pressed="true"]')).not.toBeNull();
        expect(container.textContent).toContain('open end');
    });

    it('commits a typed date and saves from the form', () => {
        const { container } = render(<DatePickerView />);
        const field = container.querySelector<HTMLInputElement>('form input')!;
        expect(field.id).not.toBe('');
        expect(container.querySelector(`label[for="${field.id}"]`)).not.toBeNull();

        fireEvent.change(field, { target: { value: '3.4.2026' } });
        fireEvent.blur(field);
        expect(field.value).toBe('03.04.2026');

        fireEvent.submit(container.querySelector('form')!);
        expect(container.textContent).toContain('Last action: Saved');
    });
});
