import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { DIALOG_EDGES } from '@noix-dev/brix-react';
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

import { DialogView } from './DialogView';

installDomShims();
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/** The engine mounts on a layout effect and hands focus back on a timer; wait both out. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const byTestId = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const buttonReading = (text: string): HTMLElement =>
    [...document.querySelectorAll<HTMLElement>('button')].find(
        (b) => b.textContent?.trim() === text,
    )!;
const press = async (el: Element) => {
    fireEvent.click(el);
    await settle();
};

describe('the dialog page', () => {
    it('opens the job move as a sheet', async () => {
        render(<DialogView />);
        await press(buttonReading('Move job #1042'));
        const sheet = document.querySelector<HTMLElement>('[role="dialog"]')!;
        expect(sheet.className).toContain('max-h-[85dvh]');
        expect(sheet.textContent).toContain('Waiting shelf');
    });

    // Fails if: the page's dialog stops naming its button, or the dialog stops reading it.
    it('starts the focus of the scrap dialog on Keep it', async () => {
        render(<DialogView />);
        await press(buttonReading('Scrap a wheel'));
        expect(document.activeElement?.textContent?.trim()).toBe('Keep it');
    });

    it('shows the bare surface section with its trigger', () => {
        const { container } = render(<DialogView />);
        expect(container.textContent).toContain('The bare surface');
        expect(buttonReading('Open the bare surface')).toBeDefined();
    });

    it('opens the bare surface with its own close button and no heading row', async () => {
        render(<DialogView />);
        expect(byTestId('dialog-surface-measured')).toBeNull();

        await press(buttonReading('Open the bare surface'));

        const surface = byTestId('dialog-surface-measured');
        expect(surface?.getAttribute('role')).toBe('dialog');
        expect(surface?.textContent).toContain('Close');
        expect(surface?.querySelector('[data-testid="dialog-close"]')).toBeNull();
    });

    it('has one opener per step, labelled with the step name', () => {
        render(<DialogView />);
        const labels = ['sm', 'md', 'lg', 'wide', 'xl', 'full'].map(
            (step) => byTestId(`dialog-size-open-${step}`)?.textContent,
        );
        expect(labels).toEqual(['sm', 'md', 'lg', 'wide', 'xl', 'full']);
        expect(document.querySelectorAll('[data-testid^="dialog-size-open-"]')).toHaveLength(6);
    });

    it('opens a step at its own width and no other', async () => {
        render(<DialogView />);
        expect(byTestId('dialog-size-measured')).toBeNull();

        await press(byTestId('dialog-size-open-xl')!);

        const tokens = byTestId('dialog-size-measured')!.className.split(/\s+/);
        expect(tokens).toContain('max-w-5xl');
        expect(tokens).not.toContain('max-w-2xl');
        expect(tokens).not.toContain('max-w-[calc(100vw-2rem)]');
    });

    const EDGE_ID = 'dialog-edge-measured';
    const panel = (): HTMLElement | null => byTestId(EDGE_ID);
    const tokensOf = (el: HTMLElement | null): string[] =>
        (el?.className ?? '').split(/\s+/).filter(Boolean);

    it('has one opener for the centred dialog and one for each edge', () => {
        render(<DialogView />);
        const labels = [
            ...document.querySelectorAll<HTMLElement>('[data-testid^="dialog-edge-open-"]'),
        ].map((b) => [b.getAttribute('data-testid'), b.textContent]);
        expect(labels).toEqual([
            ['dialog-edge-open-centred', 'Centred'],
            ['dialog-edge-open-end', 'Slide-over'],
            ['dialog-edge-open-start', 'Leading edge'],
            ['dialog-edge-open-top', 'Top'],
            ['dialog-edge-open-bottom', 'Bottom'],
        ]);
    });

    it.each([
        ['centred', 'left-1/2'],
        ['end', 'end-0'],
        ['start', 'start-0'],
        ['top', 'top-0'],
        ['bottom', 'bottom-0'],
    ] as const)('draws the one dialog at %s', async (position, inset) => {
        render(<DialogView />);
        expect(panel()).toBeNull();

        await press(byTestId(`dialog-edge-open-${position}`)!);

        const tokens = tokensOf(panel());
        expect(tokens).toContain(inset);
        const others = ['left-1/2', 'end-0', 'start-0', 'top-0', 'bottom-0'].filter(
            (t) => t !== inset,
        );
        expect(tokens.filter((t) => others.includes(t))).toEqual([]);
        if (position !== 'centred') {
            expect(DIALOG_EDGES[position].split(/\s+/).filter((t) => !tokens.includes(t))).toEqual(
                [],
            );
        }
        expect(document.querySelectorAll(`[data-testid="${EDGE_ID}"]`)).toHaveLength(1);
    });

    it('keeps the same title, body and footer in every position', async () => {
        render(<DialogView />);
        const seen: string[] = [];
        for (const position of ['centred', 'end', 'start', 'top', 'bottom']) {
            await press(byTestId(`dialog-edge-open-${position}`)!);
            const el = panel()!;
            expect(el.querySelector('[data-testid="dialog-close"]')).not.toBeNull();
            expect(el.querySelector('[data-testid="dialog-footer"]')).not.toBeNull();
            seen.push(el.textContent ?? '');
            await press(el.querySelector('[data-testid="dialog-close"]')!);
        }
        expect(new Set(seen).size).toBe(1);
    });

    it('declares the four open states the Vue page declares, in its order', () => {
        render(<DialogView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the dialog open',
            'the full step open',
            'the slide-over open',
            'the bare surface open',
        ]);
    });

    it.each([
        ['the dialog open', 'dialog-measured'],
        ['the full step open', 'dialog-size-measured'],
        ['the slide-over open', 'dialog-edge-measured'],
        ['the bare surface open', 'dialog-surface-measured'],
    ])('drives "%s" open and shut', async (name, id) => {
        render(<DialogView />);
        const state = declared.current!.find((s) => s.name === name)!;
        expect(byTestId(id)).toBeNull();
        await act(async () => {
            await state.open();
        });
        expect(byTestId(id)?.getAttribute('role')).toBe('dialog');
        await act(async () => {
            await state.close();
        });
        expect(byTestId(id)).toBeNull();
    });

    it('declares the slide-over as an open state the contrast walk can drive', async () => {
        render(<DialogView />);
        const state = declared.current!.find((s) => s.name === 'the slide-over open');
        expect(state).toBeDefined();

        await act(async () => {
            await state!.open();
        });
        expect(tokensOf(panel())).toContain('end-0');
        await act(async () => {
            await state!.close();
        });
        expect(panel()).toBeNull();
    });

    it('switches the open panel to another position without closing it', async () => {
        render(<DialogView />);
        await press(byTestId('dialog-edge-open-end')!);
        const before = panel()!;
        expect(tokensOf(before)).toContain('end-0');
        const checked = (id: string): string | null =>
            byTestId(`dialog-edge-switch-${id}`)!.getAttribute('aria-checked');
        expect(checked('end')).toBe('true');
        expect(
            document.querySelector('[data-testid="dialog-edge-measured"] [role="radiogroup"]'),
        ).not.toBeNull();

        await press(byTestId('dialog-edge-switch-top')!);

        expect(panel()).toBe(before);
        expect(tokensOf(panel())).toContain('top-0');
        expect(tokensOf(panel())).not.toContain('end-0');
        expect(checked('top')).toBe('true');
        expect(checked('end')).toBe('false');
    });

    it('passes no size step to a top or bottom sheet, so the surface has nothing to warn about', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(<DialogView />);
        for (const position of ['top', 'bottom', 'end']) {
            await press(byTestId(`dialog-edge-open-${position}`)!);
        }
        expect(warn.mock.calls.filter((a) => String(a[0]).includes('`size`'))).toEqual([]);
    });
});
