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

import { ColourPickerView } from './ColourPickerView';

installDomShims();
afterEach(cleanup);

const panel = () => document.querySelector('[data-slot="popover-panel"]');

describe('the colour picker page', () => {
    it('renders its sections and the fields the open states look for by label', () => {
        const { container } = render(<ColourPickerView />);
        const text = container.textContent ?? '';
        expect(text).toContain('A colour, none, and a colour off the palette');
        expect(text).toContain('Disabled, and refused');
        expect(text).toContain('Colours in a form');
        expect(text).toContain('Usage');
        expect(text).toContain('Mix your own');
        for (const label of ['Brand', 'Highlight', 'Border']) {
            expect(
                [...container.querySelectorAll('button[aria-label]')].filter((b) =>
                    b.getAttribute('aria-label')?.endsWith(`, ${label}`),
                ),
            ).toHaveLength(1);
        }
    });

    it('declares the three open states by name, and drives each open and shut', async () => {
        render(<ColourPickerView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the colour panel open on a palette colour',
            'the colour panel open on a custom colour, its row open',
            'the colour panel open on no colour',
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

    it('opens the custom row by itself for the colour off the palette', async () => {
        render(<ColourPickerView />);
        await act(async () => {
            await declared.current![1]!.open();
        });
        expect(panel()?.querySelector<HTMLInputElement>('input')?.value).toBe('#7A3E9D');
    });

    it('keeps the disabled field shut and shows the refusal beside the required one', () => {
        const { container } = render(<ColourPickerView />);
        const locked = [
            ...container.querySelectorAll<HTMLButtonElement>('button[aria-label]'),
        ].find((b) => b.getAttribute('aria-label')?.endsWith(', Locked'))!;
        expect(locked.disabled).toBe(true);
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Choose a colour for the badge.',
        );
    });

    it("offers the job palette by name and keeps the palette's spelling", async () => {
        const { container } = render(<ColourPickerView />);
        const field = [...container.querySelectorAll<HTMLButtonElement>('button[aria-label]')].find(
            (b) => b.getAttribute('aria-label')?.endsWith(', Job category'),
        )!;
        fireEvent.click(field);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const options = [...panel()!.querySelectorAll<HTMLElement>('[role="option"]')];
        expect(options).toHaveLength(8);
        fireEvent.click(options.find((o) => o.getAttribute('aria-label') === 'Repair red')!);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        expect(container.querySelector('[data-testid="stored-category"]')!.textContent).toBe(
            '#c0392b',
        );
    });

    it('saves from the form and says what happened', () => {
        const { container } = render(<ColourPickerView />);
        fireEvent.submit(container.querySelector('form')!);
        expect(container.textContent).toContain('Last action: Saved');
    });

    it('draws a picker inside a form field with one label, named by the field', () => {
        const { container } = render(<ColourPickerView />);
        const label = [...container.querySelectorAll('label')].find((el) =>
            el.textContent?.startsWith('Frame colour'),
        )!;
        const control = document.getElementById(label.htmlFor)!;
        expect(control.getAttribute('aria-invalid')).toBe('true');
        expect(control.getAttribute('aria-label')).toBe('Choose a colour, Frame colour');
        expect((container.textContent ?? '').split('Frame colour').length - 1).toBe(1);
    });
});
