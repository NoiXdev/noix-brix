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

import { IconPickerView } from './IconPickerView';

installDomShims();
afterEach(cleanup);

const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const triggers = (container: HTMLElement) => [
    ...container.querySelectorAll<HTMLButtonElement>('button[aria-label]'),
];

describe('the icon picker page', () => {
    it('renders its sections and the fields the open states look for by label', () => {
        const { container } = render(<IconPickerView />);
        const text = container.textContent ?? '';
        expect(text).toContain('A symbol, none, and a symbol outside the catalogue');
        expect(text).toContain('Disabled, and refused');
        expect(text).toContain('Symbols in a form');
        expect(text).toContain('Usage');
        for (const label of ['Trophy', 'Kite', 'Pin']) {
            expect(
                triggers(container).filter((b) =>
                    b.getAttribute('aria-label')?.endsWith(`, ${label}`),
                ),
            ).toHaveLength(1);
        }
    });

    it('declares the three open states by name, and drives each open and shut', async () => {
        render(<IconPickerView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the icon panel open on a catalogue symbol',
            'the icon panel open on a symbol outside the catalogue',
            'the icon panel open on no symbol',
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

    it('puts a symbol the catalogue lacks in the group on top, and only that state shows it', async () => {
        render(<IconPickerView />);
        await act(async () => {
            await declared.current![1]!.open();
        });
        expect(panel()!.textContent).toContain('Currently chosen');
        expect(panel()!.textContent).toContain('🪁');
    });

    it('keeps the disabled field shut and shows the refusal beside the required one', () => {
        const { container } = render(<IconPickerView />);
        const locked = triggers(container).find((b) =>
            b.getAttribute('aria-label')?.endsWith(', Locked'),
        )!;
        expect(locked.disabled).toBe(true);
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Choose a symbol for the category.',
        );
    });

    it('heads the remapped groups by their own words and folds digraphs in the search', async () => {
        const { container } = render(<IconPickerView />);
        expect(container.textContent).toContain('Your own group ids');
        const sign = triggers(container).find((b) =>
            b.getAttribute('aria-label')?.endsWith(', Workshop sign'),
        )!;
        fireEvent.click(sign);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const headings = [...panel()!.querySelectorAll('[role="group"] > p')].map((p) =>
            p.textContent?.trim(),
        );
        expect(headings).toEqual(expect.arrayContaining(['Locations', 'Paperwork', 'Signs']));
        expect(headings).not.toContain('Places');
        fireEvent.change(panel()!.querySelector('input')!, { target: { value: 'fahrraeder' } });
        const found = [...panel()!.querySelectorAll('[role="option"]')].map((o) =>
            o.textContent?.trim(),
        );
        expect(found).toEqual(['🚴']);
    });

    it('saves from the form and says what happened', () => {
        const { container } = render(<IconPickerView />);
        fireEvent.submit(container.querySelector('form')!);
        expect(container.textContent).toContain('Last action: Saved');
    });

    it('draws a picker inside a form field with one label, named by the field', () => {
        const { container } = render(<IconPickerView />);
        const label = [...container.querySelectorAll('label')].find((el) =>
            el.textContent?.startsWith('Mechanic symbol'),
        )!;
        const control = document.getElementById(label.htmlFor)!;
        expect(control.getAttribute('aria-invalid')).toBe('true');
        expect(control.getAttribute('aria-label')).toBe('Choose a symbol, Mechanic symbol');
        expect((container.textContent ?? '').split('Mechanic symbol').length - 1).toBe(1);
    });
});
