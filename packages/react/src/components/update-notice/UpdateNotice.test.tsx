import type { ReactNode } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UpdateNotice } from './UpdateNotice';

// What draws nothing, and so falls back to the default glyph, as a Vue slot that renders
// nothing does.
const NOTHING: [string, ReactNode][] = [
    ['undefined', undefined],
    ['null', null],
    ['false', false],
    ['true', true],
    ['an empty string', ''],
    ['whitespace', '  '],
    ['an empty fragment', <></>],
];

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const shown = (props: Partial<React.ComponentProps<typeof UpdateNotice>> = {}) =>
    render(<UpdateNotice available {...props} />);

const root = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-testid="update-notice"]') as HTMLElement;

const classList = (el: Element): string[] => Array.from(el.classList);

/** Every class on the notice and what is inside it, as one list. */
function classesOf(container: HTMLElement): string[] {
    const element = root(container);

    return [element, ...element.querySelectorAll('*')]
        .map((el) => el.getAttribute('class') ?? '')
        .join(' ')
        .split(/\s+/)
        .filter(Boolean);
}

describe('UpdateNotice', () => {
    it('draws nothing while no newer build is known', () => {
        const { container } = render(<UpdateNotice available={false} />);

        expect(container.querySelector('[data-testid="update-notice"]')).toBeNull();
        expect(container.textContent).toBe('');
    });

    it('takes a position from its consumer', () => {
        // Appending would leave `bottom-4` beside `bottom-8` and let the stylesheet pick: the
        // default has to be gone for the caller's position to take effect.
        const { container } = shown({ className: 'bottom-8 left-60' });
        const classes = classList(root(container));

        expect(classes).toEqual(expect.arrayContaining(['bottom-8', 'left-60']));
        expect(classes).not.toContain('bottom-4');
        expect(classes).not.toContain('left-4');
    });

    /**
     * The trap the docblock warns about, pinned where it fails if the behaviour changes.
     * `bottom-*` and `top-*` are different `tailwind-merge` groups, so a cross-axis move does
     * NOT clear the default: a bare `top-4` leaves the notice pinned at both edges and stretched
     * the height of the viewport. The assertion is the trap rather than the cure, because the
     * cure is what a reader would write from the same-axis example above and so proves nothing.
     */
    it('leaves the default edge in place when only the opposite edge is given', () => {
        const both = classList(root(shown({ className: 'top-4' }).container));

        expect(both).toContain('top-4');
        expect(both).toContain('bottom-4');

        // And the form the docblock gives, which does clear it.
        cleanup();
        const cleared = classList(root(shown({ className: 'bottom-auto top-4' }).container));

        expect(cleared).toContain('top-4');
        expect(cleared).not.toContain('bottom-4');
    });

    it('keeps its own live region and test id when a consumer passes those names', () => {
        // The spread sits before the component's own attributes, so a consumer's value cannot
        // win: `role="status"` is the live region this family announces from.
        const { container } = shown({ role: 'presentation', 'data-testid': 'mine' } as object);
        const notice = root(container);

        expect(notice.getAttribute('role')).toBe('status');
        expect(notice.getAttribute('data-testid')).toBe('update-notice');
    });

    it('passes other attributes and listeners on to its root', () => {
        // The class is read on its own, so the position cases stay green even if the rest of
        // the attributes stop reaching the root.
        const onClick = vi.fn();
        const { container } = shown({
            id: 'notice',
            'data-frame': 'shell',
            onClick,
        } as object);
        const notice = root(container);

        expect(notice.getAttribute('id')).toBe('notice');
        expect(notice.getAttribute('data-frame')).toBe('shell');
        fireEvent.click(notice);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('keeps its corner when nothing is passed', () => {
        expect(classList(root(shown().container))).toEqual(
            expect.arrayContaining(['bottom-4', 'left-4']),
        );
    });

    it('says what happened from the label contract', () => {
        const { container } = shown();

        expect(container.querySelector('[role="status"]')).not.toBeNull();
        expect(container.textContent).toContain('New version available');
        expect(container.querySelector('[data-testid="update-reload"]')!.textContent).toBe(
            'Reload',
        );
    });

    it('calls onReload rather than reloading the page itself', () => {
        // The page may hold unsaved input, so the reload is the application's call.
        const reload = vi.fn();
        vi.stubGlobal('location', { ...window.location, reload });
        const onReload = vi.fn();
        const { container } = shown({ onReload });

        fireEvent.click(container.querySelector('[data-testid="update-reload"]')!);

        expect(onReload).toHaveBeenCalledTimes(1);
        expect(reload).not.toHaveBeenCalled();
    });

    it('calls onDismiss', () => {
        const onDismiss = vi.fn();
        const { container } = shown({ onDismiss });

        fireEvent.click(container.querySelector('[data-testid="update-dismiss"]')!);

        expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it('names its dismiss control for a screen reader', () => {
        const dismiss = shown().container.querySelector('[data-testid="update-dismiss"]')!;

        expect(dismiss.tagName).toBe('BUTTON');
        expect(dismiss.getAttribute('aria-label')).toBeTruthy();
        expect(dismiss.textContent).toBe('');
    });

    it('draws the dismiss glyph from the icon prop when one is given', () => {
        const own = shown({ closeIcon: <i data-testid="own-glyph">x</i> }).container;
        expect(
            own.querySelector('[data-testid="update-dismiss"] [data-testid="own-glyph"]'),
        ).not.toBeNull();

        cleanup();
        const drawn = shown().container;
        // By default it is a drawn icon, not a literal character.
        expect(drawn.querySelector('[data-testid="update-dismiss"] svg')).not.toBeNull();
        expect(drawn.querySelector('[data-testid="update-dismiss"]')!.textContent).not.toContain(
            '✕',
        );
    });

    it.each(NOTHING)('falls back to the drawn icon for a closeIcon of %s', (_name, closeIcon) => {
        const { container } = shown({ closeIcon });
        expect(container.querySelector('[data-testid="update-dismiss"] svg')).not.toBeNull();
    });

    it('draws a closeIcon of 0, because React draws it', () => {
        const dismiss = shown({ closeIcon: 0 }).container.querySelector(
            '[data-testid="update-dismiss"]',
        )!;
        expect(dismiss.querySelector('svg')).toBeNull();
        expect(dismiss.textContent).toBe('0');
    });

    it('spends the second line and the glyph at 85 % alpha, not a perceptual mix', () => {
        // The gate measures an sRGB composite (`wash()`). A `color-mix(in oklab, ...)` is another
        // colour, and in dark it can read further from the ground than the pure ink does.
        const { container } = shown();
        const second = classList(container.querySelector('[data-testid="update-text"]')!);
        const dismiss = classList(container.querySelector('[data-testid="update-dismiss"]')!);

        expect(second).toContain('text-primary-foreground/85');
        expect(dismiss).toContain('text-primary-foreground/85');
        const all = classesOf(container);
        // The only mix on the notice is the shadow, and it is in srgb. Every other class, an
        // arbitrary `[color:color-mix(...)]` one included, must carry neither mix nor oklab.
        for (const cls of all.filter((c) => !c.startsWith('shadow-'))) {
            expect(cls, cls).not.toContain('color-mix');
            expect(cls, cls).not.toContain('oklab');
        }
        for (const cls of all.filter((c) => c.startsWith('shadow-'))) {
            expect(cls, cls).not.toContain('oklab');
            expect(cls, cls).toContain('in_srgb');
        }
        // A style attribute would sidestep every class check above.
        for (const el of [root(container), ...root(container).querySelectorAll('*')]) {
            expect(el.hasAttribute('style'), el.tagName).toBe(false);
        }
        // And the 85 stays the measured share: no other alpha on an ink.
        expect(all.filter((c) => /^text-primary-foreground\/\d+$/.test(c))).toEqual([
            'text-primary-foreground/85',
            'text-primary-foreground/85',
        ]);
    });

    it('names a role for every colour it draws', () => {
        const classes = classesOf(shown().container).join(' ');

        for (const forbidden of ['bg-white', 'text-white', 'text-gray-', 'dark:', '#', 'rgba']) {
            expect(classes, forbidden).not.toContain(forbidden);
        }
        // Invariant 3: a role, never a ramp rung (`text-teal-700`, `bg-gray-100/50`).
        const rungs = classes
            .split(/\s+/)
            .filter((c) =>
                /^(?:[\w-]+:)*(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|shadow|accent|caret)-[a-z]+-\d{2,3}(?:\/\d+)?$/.test(
                    c,
                ),
            );
        expect(rungs).toEqual([]);
        expect(classes).toContain('bg-primary');
        expect(classes).toContain('text-primary-foreground');
    });

    it('lets the consumer own the callbacks without leaking them to the DOM', () => {
        const { container } = shown({ onReload: vi.fn(), onDismiss: vi.fn() });

        // Fails if: the callbacks are spread onto the root as unknown attributes.
        expect(root(container).hasAttribute('onreload')).toBe(false);
        expect(root(container).hasAttribute('available')).toBe(false);
    });
});

describe('UpdateNotice types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof UpdateNotice>[0]>[] = [
            // @ts-expect-error — the notice writes its own `role`, `status`
            { role: 'textbox' },
        ];
        expect(written).toHaveLength(1);
    });
});
