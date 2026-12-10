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

import { TimePickerView } from './TimePickerView';

installDomShims();
afterEach(cleanup);

const panel = () => document.querySelector('[data-slot="popover-panel"]');
const triggers = (container: HTMLElement) => [
    ...container.querySelectorAll<HTMLButtonElement>('button[aria-label]'),
];

describe('the time picker page', () => {
    it('renders its sections and the fields the open states look for by label', () => {
        const { container } = render(<TimePickerView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Empty, chosen, and a minute off the raster');
        expect(text).toContain('Disabled, and refused');
        expect(text).toContain('Two times in a form');
        expect(text).toContain('Usage');
        for (const label of ['Arrival', 'Pickup']) {
            expect(
                triggers(container).filter((b) =>
                    b.getAttribute('aria-label')?.endsWith(`, ${label}`),
                ),
            ).toHaveLength(1);
        }
    });

    it('draws a picker inside a form field with one label, named by the field', () => {
        const { container } = render(<TimePickerView />);
        const label = [...container.querySelectorAll('label')].find((el) =>
            el.textContent?.startsWith('Hand-over time'),
        )!;
        const input = document.getElementById(label.htmlFor) as HTMLInputElement;
        expect(input.getAttribute('aria-labelledby')).toBe(label.id);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect((container.textContent ?? '').split('Hand-over time').length - 1).toBe(1);
        expect(
            triggers(container).filter(
                (b) => b.getAttribute('aria-label') === 'Choose a time, Hand-over time',
            ),
        ).toHaveLength(1);
    });

    it('reads a dotted time in the bench start field on blur', () => {
        const { container } = render(<TimePickerView />);
        const field = [...container.querySelectorAll('label')].find(
            (label) => label.textContent?.trim() === 'Bench start',
        )!;
        const input = document.getElementById(field.htmlFor) as HTMLInputElement;
        fireEvent.change(input, { target: { value: '7.30' } });
        fireEvent.blur(input);
        expect(input.value).toBe('07:30');
        expect(container.textContent).toContain('Value: 07:30');
    });

    it('declares the two open states by name, and drives each open and shut', async () => {
        render(<TimePickerView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the time panel open on a chosen time',
            'the time panel open on a minute off the raster',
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

    it('keeps the stored minute off the raster in its column, and shows it as chosen', async () => {
        render(<TimePickerView />);
        await act(async () => {
            await declared.current![1]!.open();
        });
        // `07` is also an hour, so the chosen one is looked for by its state.
        expect(panel()!.querySelectorAll('[data-value="07"][aria-selected="true"]')).toHaveLength(
            1,
        );
    });

    it('keeps the disabled field shut and shows the refusal beside the required one', () => {
        const { container } = render(<TimePickerView />);
        const locked = triggers(container).find((b) =>
            b.getAttribute('aria-label')?.endsWith(', Closing'),
        )!;
        expect(locked.disabled).toBe(true);
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Say when the doors open.',
        );
    });

    it('saves from the form and says what happened', () => {
        const { container } = render(<TimePickerView />);
        fireEvent.submit(container.querySelector('form')!);
        expect(container.textContent).toContain('Last action: Saved');
    });

    // Stage 3d: the footer, on the Collection field and on a required one.
    it('clears the collection time from the footer, and draws no Clear on the required field', async () => {
        const { container } = render(<TimePickerView />);
        expect(container.textContent).toContain('Collection: 16:30');
        const open = async (label: string) => {
            const trigger = triggers(container).find((b) =>
                b.getAttribute('aria-label')?.endsWith(`, ${label}`),
            )!;
            await act(async () => {
                fireEvent.click(trigger);
                await new Promise((resolve) => setTimeout(resolve, 20));
            });
            return [...panel()!.querySelectorAll('button:not([role="option"])')];
        };
        expect((await open('Drop-off')).map((b) => b.textContent)).toEqual(['Done']);
        await act(async () => {
            fireEvent.click(panel()!.querySelector('button:not([role="option"])')!);
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
        const footer = await open('Collection');
        expect(footer.map((b) => b.textContent)).toEqual(['Clear', 'Done']);
        await act(async () => {
            fireEvent.click(footer[0]!);
            await new Promise((resolve) => setTimeout(resolve, 20));
        });
        expect(container.textContent).toContain('Collection: …');
        expect(panel()).toBeNull();
    });
});
