import { act, cleanup, render } from '@testing-library/react';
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

import { PopoverPanelView } from './PopoverPanelView';

installDomShims();
afterEach(cleanup);

describe('the popover panel page', () => {
    it('renders its four sections and a trigger the contrast walk can find', () => {
        const { container } = render(<PopoverPanelView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Popover panel');
        expect(text).toContain('A list of actions');
        expect(text).toContain('Disabled, and driven from outside');
        expect(text).toContain('A panel with a field in a form');
        expect(text).toContain('Usage');
        expect(
            [...container.querySelectorAll('button[aria-label]')].filter((b) =>
                b.getAttribute('aria-label')?.endsWith(', Actions'),
            ),
        ).toHaveLength(1);
    });

    it('declares the one open state, and drives the panel open and shut with it', async () => {
        render(<PopoverPanelView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the popover panel open on a list of actions',
        ]);
        const [state] = declared.current!;

        await act(async () => {
            await state!.open();
        });
        const panel = document.querySelector('[data-slot="popover-panel"]');
        expect(panel?.querySelector('button')).not.toBeNull();

        await act(async () => {
            await state!.close();
        });
        expect(document.querySelector('[data-slot="popover-panel"]')).toBeNull();
    });

    it('draws one panel into the framed bench and one in place', async () => {
        const { container } = render(<PopoverPanelView />);
        const press = async (label: string) => {
            const trigger = [...container.querySelectorAll('button')].find(
                (b) => b.textContent === label,
            )!;
            await act(async () => {
                trigger.click();
                await new Promise((resolve) => setTimeout(resolve, 0));
            });
        };
        const frame = container.querySelector('[data-testid="repair-bench-frame"]')!;

        await press('Parts on the bench');
        expect(frame.textContent).toContain('Chain, cassette, two brake pads.');

        await press('Parts in place');
        const inPlace = [...document.querySelectorAll('[data-slot="popover-panel"]')].find((p) =>
            p.textContent?.includes('Drawn beside its trigger.'),
        )!;
        expect(container.contains(inPlace)).toBe(true);
        expect(frame.contains(inPlace)).toBe(false);
    });
});
