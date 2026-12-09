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

import { AddressFieldView } from './AddressFieldView';

installDomShims();
afterEach(cleanup);

const byTestid = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

describe('the address field page', () => {
    it('renders its sections', () => {
        const { container } = render(<AddressFieldView />);
        const text = container.textContent ?? '';
        expect(text).toContain('A filled summary and an empty one');
        expect(text).toContain('Disabled, and refused');
        expect(text).toContain('An address in a form');
        expect(text).toContain('Usage');
        expect(text).toContain('Lindenallee 14');
    });

    it('declares the two open states by name, and drives each open and shut', async () => {
        render(<AddressFieldView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the address dialog open on a filled address',
            'the address dialog open on an empty address',
        ]);
        for (const state of declared.current!) {
            await act(async () => {
                await state.open();
            });
            expect(byTestid('dialog-footer')).not.toBeNull();
            await act(async () => {
                await state.close();
            });
            expect(byTestid('dialog-footer')).toBeNull();
        }
    });

    it('takes a saved address over into the summary', async () => {
        const { container } = render(<AddressFieldView />);
        const edit = [
            ...container.querySelectorAll<HTMLElement>('[data-testid="address-edit"]'),
        ].find((el) => el.getAttribute('aria-label')?.endsWith(', Billing'))!;
        fireEvent.click(edit);
        await settle();
        fireEvent.change(document.querySelector('[data-part="city"] input')!, {
            target: { value: 'Bremen' },
        });
        fireEvent.click(
            [...document.querySelectorAll('[role="dialog"] button')].find(
                (b) => b.textContent?.trim() === 'Save',
            )!,
        );
        await settle();
        expect(container.textContent).toContain('Bremen');
    });

    it('shows the extra line in the summary and opens on the default country', async () => {
        const { container } = render(<AddressFieldView />);
        expect(container.textContent).toContain('An extra line and a default country');
        expect(container.textContent).toContain('c/o Riverside Cycles');
        expect(container.textContent).toContain('Rear entrance, courtyard');
        const edit = [
            ...container.querySelectorAll<HTMLElement>('[data-testid="address-edit"]'),
        ].find((el) => el.getAttribute('aria-label')?.endsWith(', Pick-up'))!;
        fireEvent.click(edit);
        await settle();
        expect(document.querySelector<HTMLInputElement>('[data-part="country"] input')!.value).toBe(
            'Germany',
        );
        expect(document.querySelector('[data-part="addition"] textarea')).not.toBeNull();
    });
});
