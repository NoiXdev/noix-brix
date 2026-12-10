import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { ContextMenu, Dialog, type RowMenuAction } from '../../index';
import * as family from './index';

installDomShims();

afterEach(() => {
    cleanup();
    // Ends a key's held `contextmenu` (core's holdKeyContextmenu), which outlives its test.
    document.dispatchEvent(new Event('pointerdown'));
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

const rename = vi.fn();
const actions = (): RowMenuAction[] => [
    { label: 'Rename', handler: rename, testid: 'rename' },
    { label: 'Duplicate', handler: vi.fn() },
    { label: 'Remove', handler: vi.fn(), danger: true, testid: 'remove' },
];

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const card = (testid = 'card'): HTMLElement =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!;
const panels = (): NodeListOf<HTMLElement> => document.querySelectorAll('[role="menu"]');
const labels = (): string[] =>
    [...document.querySelectorAll('[role="menuitem"]')].map((row) => row.textContent ?? '');

const contextOn = (target: Element, clientX = 60, clientY = 40): boolean =>
    fireEvent.contextMenu(target, { clientX, clientY });
const keyOn = (target: Element, init: KeyboardEventInit): boolean =>
    fireEvent.keyDown(target, init);

/** The cursor anchor the panel is placed against sits at the point it was opened at. */
const landedX = (): number =>
    parseFloat(
        document.body.querySelector<HTMLElement>('span[aria-haspopup="menu"]')?.style.left ?? '',
    );

function boxAt(el: HTMLElement, left: number, top: number): void {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        x: left,
        y: top,
        left,
        top,
        right: left + 200,
        bottom: top + 80,
        width: 200,
        height: 80,
        toJSON: () => ({}),
    } as DOMRect);
}

describe('ContextMenu', () => {
    it('exports the family', () => {
        expect(Object.keys(family)).toEqual(['ContextMenu']);
    });

    it('draws no element of its own and keeps the child as written', async () => {
        const { container } = render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" id="wheel-7" className="rounded-lg">
                    Front wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        expect(container.innerHTML).toBe(
            '<div data-testid="card" id="wheel-7" class="rounded-lg">Front wheel</div>',
        );
    });

    it('opens at the pointer on a right-click', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        const allowed = contextOn(card(), 140, 60);
        await settle();
        expect(allowed).toBe(false);
        expect(labels()).toEqual(['Rename', 'Duplicate', 'Remove']);
        expect(landedX()).toBe(140);
        expect((document.activeElement as HTMLElement).dataset.testid).toBe('rename');
        // Named by the cursor anchor it is opened from, the trigger of the cursor path.
        const by = panels()[0]!.getAttribute('aria-labelledby');
        expect(document.getElementById(by ?? '')?.getAttribute('aria-label')).toBe('Actions');
    });

    it("keeps the browser's menu on a link inside the target", async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card">
                    Front wheel{' '}
                    <a data-testid="link" href="/parts/7">
                        spec sheet
                    </a>
                </div>
            </ContextMenu>,
        );
        await settle();
        expect(contextOn(card('link'))).toBe(true);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    it("opens from the keyboard at the target's start, and focus returns there", async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" tabIndex={0}>
                    Rear wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        boxAt(card(), 30, 12);
        act(() => card().focus());
        expect(keyOn(card(), { key: 'F10', shiftKey: true })).toBe(false);
        await settle();
        expect(panels()).toHaveLength(1);
        expect(landedX()).toBe(30);
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(card());
        keyOn(card(), { key: 'ContextMenu' });
        await settle();
        expect(panels()).toHaveLength(1);
    });

    it('opens at the end edge of a right-to-left target', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" tabIndex={0} style={{ direction: 'rtl' }}>
                    Rear wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        boxAt(card(), 30, 12);
        keyOn(card(), { key: 'ContextMenu' });
        await settle();
        expect(landedX()).toBe(230);
    });

    it('opens once for a held key, and not from a key on an element inside', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card" tabIndex={0}>
                    <button data-testid="inner" type="button">
                        Edit
                    </button>
                </div>
            </ContextMenu>,
        );
        await settle();
        expect(keyOn(card(), { key: 'ContextMenu', repeat: true })).toBe(false);
        keyOn(card('inner'), { key: 'ContextMenu' });
        await settle();
        expect(panels()).toHaveLength(0);
    });

    it('marks the target while open', async () => {
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        contextOn(card());
        await settle();
        expect(card().getAttribute('data-menu-open')).toBe('');
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(card().hasAttribute('data-menu-open')).toBe(false);
    });

    it('returns focus to the element that held it, for a target that cannot take it', async () => {
        const before = document.createElement('button');
        before.type = 'button';
        document.body.append(before);
        before.focus();
        render(
            <ContextMenu actions={actions()}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        contextOn(card());
        await settle();
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.activeElement).toBe(before);
    });

    it('opens nothing for an empty list', async () => {
        render(
            <ContextMenu actions={[]}>
                <div data-testid="card" tabIndex={0}>
                    Front wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        expect(contextOn(card())).toBe(true);
        expect(keyOn(card(), { key: 'ContextMenu' })).toBe(true);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    it('switches between two targets', async () => {
        render(
            <>
                <ContextMenu actions={actions()}>
                    <div data-testid="card">Front wheel</div>
                </ContextMenu>
                <ContextMenu actions={[{ label: 'Order more', handler: vi.fn(), testid: 'order' }]}>
                    <div data-testid="tube">Spare tube</div>
                </ContextMenu>
            </>,
        );
        await settle();
        contextOn(card());
        await settle();
        const tube = card('tube');
        Object.defineProperty(document, 'elementFromPoint', {
            configurable: true,
            value: () => tube,
        });
        try {
            fireEvent.pointerDown(document.documentElement, { button: 2 });
            const allowed = contextOn(document.documentElement, 220, 50);
            await settle();
            expect(allowed).toBe(false);
            expect(panels()).toHaveLength(1);
            expect(labels()).toEqual(['Order more']);
            expect(tube.getAttribute('data-menu-open')).toBe('');
            expect(card().hasAttribute('data-menu-open')).toBe(false);
        } finally {
            delete (document as unknown as Record<string, unknown>).elementFromPoint;
        }
    });

    it('reports the chosen command after its handler', async () => {
        const seen: string[] = [];
        rename.mockImplementation(() => seen.push('handler'));
        render(
            <ContextMenu actions={actions()} onSelect={(id) => seen.push(`select ${id}`)}>
                <div data-testid="card">Front wheel</div>
            </ContextMenu>,
        );
        await settle();
        contextOn(card());
        await settle();
        act(() => card('rename').click());
        await settle();
        expect(seen).toEqual(['handler', 'select rename']);
    });

    it("runs the child's handlers first, and the menu still opens after a veto", async () => {
        const seen: boolean[] = [];
        render(
            <ContextMenu actions={actions()}>
                <div
                    data-testid="card"
                    onContextMenu={(event) => {
                        seen.push(event.defaultPrevented);
                        event.preventDefault();
                    }}
                >
                    Front wheel
                </div>
            </ContextMenu>,
        );
        await settle();
        contextOn(card());
        await settle();
        expect(seen).toEqual([false]);
        expect(panels()).toHaveLength(1);
    });

    it("keeps the child's ref: an object, a function and one that returns a cleanup", async () => {
        const object = { current: null as HTMLDivElement | null };
        const fn = vi.fn();
        const cleanupFn = vi.fn();
        const withCleanup = vi.fn(() => cleanupFn);
        const { unmount } = render(
            <>
                <ContextMenu actions={actions()}>
                    <div data-testid="a" ref={object} />
                </ContextMenu>
                <ContextMenu actions={actions()}>
                    <div data-testid="b" ref={fn} />
                </ContextMenu>
                <ContextMenu actions={actions()}>
                    <div data-testid="c" ref={withCleanup} />
                </ContextMenu>
            </>,
        );
        await settle();
        expect(object.current).toBe(card('a'));
        expect(fn).toHaveBeenCalledWith(card('b'));
        expect(withCleanup).toHaveBeenCalledWith(card('c'));
        unmount();
        expect(cleanupFn).toHaveBeenCalledTimes(1);
    });

    it('closes one layer per Escape inside a dialog', async () => {
        function Host() {
            const [open, setOpen] = useState(true);
            return (
                <Dialog open={open} onOpenChange={setOpen} title="Parts">
                    <ContextMenu actions={actions()}>
                        <div data-testid="card" tabIndex={0}>
                            Rear wheel
                        </div>
                    </ContextMenu>
                </Dialog>
            );
        }
        render(
            <StrictMode>
                <Host />
            </StrictMode>,
        );
        await settle();
        contextOn(card());
        await settle();
        expect(panels()).toHaveLength(1);
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        expect(document.activeElement).toBe(card());
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('warns in development when it is given more than one element', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(
            // @ts-expect-error -- two children is the case the warning is for.
            <ContextMenu actions={actions()}>
                <div>Front wheel</div>
                <div>Rear wheel</div>
            </ContextMenu>,
        );
        await settle();
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('one element'));
    });
});
