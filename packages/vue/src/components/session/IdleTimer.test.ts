import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { IDLE_TIMER_ORANGE_MS } from '../../lib/sessionMonitor';
import IdleTimer from './IdleTimer.vue';

const chip = (props: { remainingMs: number; collapsed?: boolean; warnFromMs?: number }) =>
    mount(IdleTimer, { props });

/** Every class on the chip and what is inside it, as exact tokens. */
function classesOf(wrapper: ReturnType<typeof chip>): string[] {
    return [wrapper.element, ...wrapper.element.querySelectorAll('*')]
        .map((el) => el.getAttribute('class') ?? '')
        .join(' ')
        .split(/\s+/)
        .filter(Boolean);
}

describe('IdleTimer', () => {
    it('counts whole minutes while a minute or more is left', () => {
        const wrapper = chip({ remainingMs: 7_182_000 });

        expect(wrapper.get('[data-testid="idle-timer-value"]').text()).toBe('120');
        expect(wrapper.get('[data-testid="idle-timer-unit"]').text()).toBe('min');
    });

    it('counts seconds in the last minute', () => {
        const wrapper = chip({ remainingMs: 59_000 });

        expect(wrapper.get('[data-testid="idle-timer-value"]').text()).toBe('59');
        expect(wrapper.get('[data-testid="idle-timer-unit"]').text()).toBe('s');
    });

    it('says what it counts, in words a screen reader can use', () => {
        const wrapper = chip({ remainingMs: 59_000 });

        expect(wrapper.attributes('title')).toBe('Sign-out after inactivity');
        expect(wrapper.text()).toContain('Signing out in');
    });

    it('turns to the warning tone at five minutes', () => {
        const wrapper = chip({ remainingMs: IDLE_TIMER_ORANGE_MS });

        expect(wrapper.attributes('data-tone')).toBe('warning');
        expect(classesOf(wrapper)).toContain('text-warning-on-wash');
    });

    it('stays in the resting tone just above five minutes', () => {
        const wrapper = chip({ remainingMs: IDLE_TIMER_ORANGE_MS + 1 });

        expect(wrapper.attributes('data-tone')).toBe('resting');
        expect(classesOf(wrapper)).toContain('text-muted-foreground');
        expect(classesOf(wrapper)).not.toContain('text-warning-on-wash');
    });

    it('puts the unit under the number when collapsed, and beside it otherwise', () => {
        const beside = chip({ remainingMs: 59_000 });
        const under = chip({ remainingMs: 59_000, collapsed: true });

        expect(beside.attributes('data-collapsed')).toBe('false');
        expect(classesOf(beside)).not.toContain('flex-col');
        expect(under.attributes('data-collapsed')).toBe('true');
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

    it('warns from the given time', () => {
        const wrapper = chip({ remainingMs: 9_000, warnFromMs: 10_000 });
        expect(wrapper.attributes('data-tone')).toBe('warning');
        const later = chip({ remainingMs: 11_000, warnFromMs: 10_000 });
        expect(later.attributes('data-tone')).toBe('resting');
    });
});
