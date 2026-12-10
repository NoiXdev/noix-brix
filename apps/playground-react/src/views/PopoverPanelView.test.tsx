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

    it("draws the first bench's dialog and menu into its target, the second's dialog in place", async () => {
        const { container } = render(<PopoverPanelView />);
        const target = document.getElementById('portal-bench-target')!;
        const inPlace = document.getElementById('portal-bench-in-place')!;
        const controls = document.querySelector('[data-testid="portal-bench-target-controls"]')!;
        const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
        const button = (scope: Element, label: string) =>
            [...scope.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;
        const dialogs = () =>
            [...document.querySelectorAll('[role="dialog"]')].filter((d) =>
                d.textContent?.includes('Repair job 1042'),
            );

        await act(async () => {
            button(controls, 'Show job 1042').click();
            await settle();
        });
        expect(dialogs()).toHaveLength(1);
        expect(target.contains(dialogs()[0]!)).toBe(true);
        await act(async () => {
            fireEvent.keyDown(dialogs()[0]!, { key: 'Escape' });
            await settle();
        });
        expect(dialogs()).toHaveLength(0);

        await act(async () => {
            fireEvent.pointerDown(button(controls, 'Job actions'), { button: 0, ctrlKey: false });
            await settle();
        });
        const menu = document.querySelector('[data-slot="menu-content"]')!;
        expect(menu.textContent).toContain('Mark as ready');
        expect(target.contains(menu)).toBe(true);
        await act(async () => {
            fireEvent.keyDown(menu, { key: 'Escape' });
            await settle();
        });

        await act(async () => {
            button(inPlace, 'Show job 1042').click();
            await settle();
        });
        const inPlaceDialog = dialogs().find((d) => inPlace.contains(d));
        expect(inPlaceDialog).toBeDefined();
        expect(target.contains(inPlaceDialog!)).toBe(false);
        expect(container.contains(inPlaceDialog!)).toBe(true);
    });
});
