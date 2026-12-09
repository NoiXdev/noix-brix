import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { IDLE_TIMER_ORANGE_MS } from '../../sessionMonitor';
import { IdleTimer } from './IdleTimer';

afterEach(cleanup);

type ChipProps = Parameters<typeof IdleTimer>[0];

function chip(props: ChipProps): HTMLElement {
    const { container } = render(<IdleTimer {...props} />);
    return container.firstElementChild as HTMLElement;
}

/** Every class on the chip and what is inside it, as exact tokens. */
function classesOf(el: HTMLElement): string[] {
    return [el, ...el.querySelectorAll('*')]
        .map((node) => node.getAttribute('class') ?? '')
        .join(' ')
        .split(/\s+/)
        .filter(Boolean);
}

const part = (el: HTMLElement, id: string) =>
    el.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

describe('IdleTimer', () => {
    it('counts whole minutes while a minute or more is left', () => {
        const el = chip({ remainingMs: 7_182_000 });

        expect(part(el, 'idle-timer-value').textContent).toBe('120');
        expect(part(el, 'idle-timer-unit').textContent).toBe('min');
    });

    it('counts seconds in the last minute', () => {
        const el = chip({ remainingMs: 59_000 });

        expect(part(el, 'idle-timer-value').textContent).toBe('59');
        expect(part(el, 'idle-timer-unit').textContent).toBe('s');
    });

    it('says what it counts, in words a screen reader can use', () => {
        const el = chip({ remainingMs: 59_000 });

        expect(el.getAttribute('title')).toBe('Sign-out after inactivity');
        expect(el.textContent).toContain('Signing out in');
    });

    it('turns to the warning tone at five minutes', () => {
        const el = chip({ remainingMs: IDLE_TIMER_ORANGE_MS });

        expect(el.getAttribute('data-tone')).toBe('warning');
        expect(classesOf(el)).toContain('text-warning-on-wash');
    });

    it('stays in the resting tone just above five minutes', () => {
        const el = chip({ remainingMs: IDLE_TIMER_ORANGE_MS + 1 });

        expect(el.getAttribute('data-tone')).toBe('resting');
        expect(classesOf(el)).toContain('text-muted-foreground');
        expect(classesOf(el)).not.toContain('text-warning-on-wash');
    });

    it('puts the unit under the number when collapsed, and beside it otherwise', () => {
        const beside = chip({ remainingMs: 59_000 });
        const under = chip({ remainingMs: 59_000, collapsed: true });

        expect(beside.getAttribute('data-collapsed')).toBe('false');
        expect(classesOf(beside)).not.toContain('flex-col');
        expect(under.getAttribute('data-collapsed')).toBe('true');
        expect(classesOf(under)).toContain('flex-col');
    });

    /** The declared shape of each tone, as exact class tokens (`/40` and `/10` are different ones). */
    it('names a role for every colour it draws', () => {
        const resting = classesOf(chip({ remainingMs: IDLE_TIMER_ORANGE_MS + 1 }));
        const warning = classesOf(chip({ remainingMs: IDLE_TIMER_ORANGE_MS }));

        expect(resting).toEqual(
            expect.arrayContaining(['border-border', 'bg-muted/40', 'text-muted-foreground']),
        );
        expect(warning).toEqual(
            expect.arrayContaining(['border-warning/40', 'bg-warning/10', 'text-warning-on-wash']),
        );
        // No ramp rung, no `dark:` branch, no mix: the roles already flip. A rung is a numeric
        // suffix on a colour utility, whatever the name before it (`text-warning-500` is one)
        // and whatever variant prefixes it (`hover:text-warning-600`).
        const rungs = [...resting, ...warning].filter((c) =>
            /^(?:[\w-]+:)*(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|shadow|accent|caret)-[a-z]+-\d{2,3}(?:\/\d+)?$/.test(
                c,
            ),
        );
        expect(rungs).toEqual([]);
        for (const cls of [...resting, ...warning]) {
            expect(cls).not.toMatch(/^dark:/);
        }
    });

    it('is a timer, with its data-slot', () => {
        const el = chip({ remainingMs: 59_000 });

        expect(el.getAttribute('role')).toBe('timer');
        expect(el.getAttribute('data-slot')).toBe('idle-timer');
        expect(el.getAttribute('data-testid')).toBe('idle-timer');
    });

    // The fallthrough, as the Vue component's single root gives it: onto the chip.
    describe('what a consumer can pass', () => {
        it('lets a className of the consumer win through tailwind-merge', () => {
            const el = chip({ remainingMs: 59_000, className: 'px-4' });
            const tokens = el.className.split(/\s+/);

            expect(tokens).toContain('px-4');
            expect(tokens).not.toContain('px-2');
        });

        it('lands a data attribute on the chip', () => {
            const el = chip({ remainingMs: 59_000, ['data-extra' as string]: 'yes' });

            expect(el.getAttribute('data-extra')).toBe('yes');
        });

        it('does not let a consumer overwrite its data-slot, role or state attributes', () => {
            const el = chip({
                remainingMs: IDLE_TIMER_ORANGE_MS,
                collapsed: true,
                ['data-slot' as string]: 'mine',
                ['data-tone' as string]: 'resting',
                ['data-collapsed' as string]: 'false',
                role: 'status',
            });

            expect(el.getAttribute('data-slot')).toBe('idle-timer');
            expect(el.getAttribute('data-tone')).toBe('warning');
            expect(el.getAttribute('data-collapsed')).toBe('true');
            expect(el.getAttribute('role')).toBe('timer');
        });

        it('erases nothing when a consumer prop arrives as undefined', () => {
            const el = chip({
                remainingMs: 59_000,
                collapsed: undefined,
                className: undefined,
                title: undefined,
                role: undefined,
                ['data-slot' as string]: undefined,
                ['data-testid' as string]: undefined,
                ['data-tone' as string]: undefined,
            });

            expect(el.getAttribute('data-slot')).toBe('idle-timer');
            expect(el.getAttribute('data-testid')).toBe('idle-timer');
            expect(el.getAttribute('data-tone')).toBe('warning');
            expect(el.getAttribute('data-collapsed')).toBe('false');
            expect(el.getAttribute('role')).toBe('timer');
            expect(el.getAttribute('title')).toBe('Sign-out after inactivity');
            expect(el.className).toContain('px-2');
        });

        it('lets a consumer name its own test id and title, as a Vue attribute would', () => {
            const el = chip({
                remainingMs: 59_000,
                title: 'Idle sign-out',
                ['data-testid' as string]: 'mine',
            });

            expect(el.getAttribute('data-testid')).toBe('mine');
            expect(el.getAttribute('title')).toBe('Idle sign-out');
        });
    });

    it('warns from the given time', () => {
        const el = chip({ remainingMs: 9_000, warnFromMs: 10_000 });
        expect(el.getAttribute('data-tone')).toBe('warning');
        const later = chip({ remainingMs: 11_000, warnFromMs: 10_000 });
        expect(later.getAttribute('data-tone')).toBe('resting');
    });
});
