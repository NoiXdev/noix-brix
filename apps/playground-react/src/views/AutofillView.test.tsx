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

import { AutofillView } from './AutofillView';

installDomShims();
afterEach(cleanup);

const byTestid = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const button = (text: string) =>
    [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

describe('the autofill page', () => {
    it('renders its sections', () => {
        const { container } = render(<AutofillView />);
        const text = container.textContent ?? '';
        expect(text).toContain('One pick');
        expect(text).toContain('Several, with a limit');
        expect(text).toContain('Empty and refused');
        expect(text).toContain('Inside a job form');
        expect(text).toContain('Usage');
    });

    it('declares the two open states by name, and drives each open and shut', async () => {
        render(<AutofillView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the single dialog',
            'the multiple dialog with a refusal',
        ]);
        for (const state of declared.current!) {
            await act(async () => {
                await state.open();
            });
            expect(byTestid('autofill-search')).not.toBeNull();
            await act(async () => {
                await state.close();
            });
            expect(byTestid('autofill-search')).toBeNull();
        }
    });

    it('shows the refusal in the declared multiple state', async () => {
        render(<AutofillView />);
        await act(async () => {
            await declared.current![1]!.open();
        });
        expect(byTestid('autofill-error')?.textContent).toContain('Cassette 11-34');
    });

    it('takes a single pick over into the page and closes', async () => {
        render(<AutofillView />);
        fireEvent.click(button('Pick a service'));
        await settle();
        fireEvent.click(byTestid('autofill-entry-s-2')!);
        await settle();
        expect(document.body.textContent).toContain('Picked: Wheel truing');
        expect(byTestid('autofill-search')).toBeNull();
    });

    it('saves a ticked set, then closes; a refused one stays open with only it ticked', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        try {
            render(<AutofillView />);
            fireEvent.click(button('Add parts from the shelf'));
            await settle();
            fireEvent.click(byTestid('autofill-entry-p-5')!);
            fireEvent.click(byTestid('autofill-entry-p-1')!);
            fireEvent.click(byTestid('autofill-confirm')!);
            expect(byTestid('autofill-cancel')?.hasAttribute('disabled')).toBe(true);
            await act(async () => {
                await vi.advanceTimersByTimeAsync(700);
            });
            expect(byTestid('autofill-error')?.textContent).toContain('Cassette 11-34');
            expect(byTestid('autofill-entry-p-5')?.getAttribute('aria-checked')).toBe('true');
            expect(byTestid('autofill-entry-p-1')?.hasAttribute('disabled')).toBe(true);
            expect(byTestid('autofill-confirm')?.textContent?.trim()).toBe('Add 1 to the bill');
        } finally {
            vi.useRealTimers();
        }
    });
});
