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

import { SelectView } from './SelectView';

installDomShims();
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));

describe('the select page', () => {
    it('renders its sections and a trigger for each demonstration', () => {
        const { container } = render(<SelectView />);
        const text = container.textContent ?? '';
        expect(text).toContain('A plain list, and one with groups');
        expect(text).toContain('Two heights');
        expect(text).toContain('One tag');
        expect(text).toContain('Focus, open, disabled and invalid');
        expect(text).toContain('A long list scrolls');
        expect(text).toContain('Your own scroll arrows');
        expect(text).toContain('Your own arrow and tick');
        expect(text).toContain('A select among its neighbours');
        expect(text).toContain('An empty entry');
        expect(text).toContain('Usage');
        expect(container.querySelectorAll('[data-slot="select-trigger"]')).toHaveLength(14);
    });

    it('hands the form field id to the select, so the label names it', () => {
        const { container } = render(<SelectView />);
        const label = Array.from(container.querySelectorAll('label')).find(
            (l) => l.textContent === 'Assigned mechanic',
        )!;
        expect(document.getElementById(label.htmlFor)?.getAttribute('role')).toBe('combobox');
    });

    it('draws the one-tag fields at full width, named by their form fields', () => {
        const { container } = render(<SelectView />);
        for (const name of ['Frame size', 'Frame size, checked']) {
            const label = Array.from(container.querySelectorAll('label')).find(
                (l) => l.textContent === name,
            )!;
            const trigger = document.getElementById(label.htmlFor)!;
            expect(trigger.getAttribute('role')).toBe('combobox');
            expect(trigger.className.split(/\s+/)).toContain('w-full');
        }
        const checked = Array.from(container.querySelectorAll('label')).find(
            (l) => l.textContent === 'Frame size, checked',
        )!;
        expect(document.getElementById(checked.htmlFor)?.getAttribute('aria-invalid')).toBe('true');
    });

    it('declares the two open states', () => {
        render(<SelectView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the list open, one row highlighted',
            'the grouped list open, one row highlighted',
        ]);
    });

    it('drives the list open and shut with a state, and puts the highlight on the named row', async () => {
        render(<SelectView />);
        const [state] = declared.current!;
        // A pointer move gives the row real focus in the engine, which a document in jsdom has.
        await act(async () => {
            await state!.open();
        });
        const row = document.querySelector('[data-testid="select-measured-item"]')!;
        expect(row.getAttribute('role')).toBe('option');
        expect(row.hasAttribute('data-highlighted')).toBe(true);

        await act(async () => {
            await state!.close();
        });
        await settle();
        expect(document.querySelector('[role="listbox"]')).toBeNull();
    });

    it('refuses the reading when no row lights up, rather than reporting a clean list', async () => {
        render(<SelectView />);
        const [state] = declared.current!;
        // A pane without focus: the engine never hears the focus event.
        vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => {});
        let failure: unknown;
        await act(async () => {
            try {
                await state!.open();
            } catch (error) {
                failure = error;
            }
        });
        expect(String(failure)).toContain('left no data-highlighted');
        expect(String(failure)).toContain('real focus event');
        await act(async () => {
            await state!.close();
        });
    });

    it('drives the grouped list as well', async () => {
        render(<SelectView />);
        const state = declared.current![1]!;
        await act(async () => {
            await state.open();
        });
        const row = document.querySelector('[data-testid="select-measured-group-item"]')!;
        expect(row.hasAttribute('data-highlighted')).toBe(true);
        expect(document.querySelectorAll('[data-slot="select-group"]')).toHaveLength(2);
        await act(async () => {
            await state.close();
        });
    });

    it('chooses an option with a click and shows it in the trigger', async () => {
        const { container } = render(<SelectView />);
        const trigger = container.querySelector<HTMLElement>('[aria-label="Small height"]')!;
        fireEvent.keyDown(trigger, { key: 'Enter' });
        await settle();
        fireEvent.click(
            [...document.querySelectorAll('[role="option"]')].find(
                (o) => o.textContent === 'Other',
            )!,
        );
        await settle();
        expect(trigger.textContent).toContain('Other');
    });
});
