import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { stateToneDotClasses } from '../badge';
import { STATUS_DOT_HOLLOW } from '../status-dot/statusDotClasses';
import { PresenceChip, type PresenceChipProps } from './PresenceChip';
import { PRESENCE_CHIP_FOCUS } from './presenceClasses';

installDomShims();
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

function draw(props: Partial<PresenceChipProps> = {}) {
    return render(<PresenceChip presence="available" {...props} />).container;
}
const root = (container: Element) =>
    container.querySelector<HTMLElement>('[data-slot="presence-chip"]')!;
const part = (container: Element, slot: string) =>
    container.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
/** What a screen reader reads: the text of every part not hidden from it. */
const read = (container: Element) => {
    const clone = root(container).cloneNode(true) as HTMLElement;
    clone.querySelectorAll('[aria-hidden="true"]').forEach((node) => node.remove());
    return clone.textContent!.replace(/\s+/g, ' ').trim();
};

describe('PresenceChip', () => {
    it.each([
        ['available', 'Available', stateToneDotClasses.success],
        ['busy', 'Busy', stateToneDotClasses.danger],
        ['meeting', 'In a meeting', stateToneDotClasses.danger],
        ['away', 'Away', stateToneDotClasses.warning],
        ['do-not-disturb', 'Do not disturb', stateToneDotClasses.danger],
        ['unknown', 'Unknown', STATUS_DOT_HOLLOW],
    ] as const)('prints %s with its dot', (presence, word, tone) => {
        const container = draw({ presence });
        expect(part(container, 'presence-chip-word')!.textContent!.trim()).toBe(word);
        const dot = part(container, 'presence-chip-dot')!;
        for (const name of tone.split(' ')) expect(dot.classList).toContain(name);
        expect(dot.getAttribute('aria-hidden')).toBe('true');
    });

    it('reads the word, the time and the hand-set mark in order', () => {
        const container = draw({ presence: 'busy', until: '14:30', manual: true });
        expect(read(container)).toBe('Busy until 14:30, set by hand');
        expect(part(container, 'presence-chip-manual')!.classList).toContain('sr-only');
        expect(part(container, 'presence-chip-glyph')).not.toBeNull();
    });

    it('prints hidden with a crossed eye and no dot, time or pencil', () => {
        const container = draw({ presence: 'hidden', until: '14:30', manual: true });
        expect(read(container)).toBe('Status hidden');
        expect(part(container, 'presence-chip-dot')).toBeNull();
        expect(part(container, 'presence-chip-until')).toBeNull();
        expect(part(container, 'presence-chip-manual')).toBeNull();
        expect(part(container, 'presence-chip-glyph')).not.toBeNull();
    });

    it("takes the caller's word and draws an unknown presence as unknown", () => {
        expect(read(draw({ presence: 'busy', state: 'On a call' }))).toBe('On a call');
        const stray = draw({ presence: 'lunch' as never });
        expect(root(stray).dataset.presence).toBe('unknown');
        expect(read(stray)).toBe('Unknown');
    });

    it('draws the face form: a hidden face, the name, a hidden separator, then the state', () => {
        const container = draw({ presence: 'away', name: 'Nadia Kraus', until: '15:00' });
        expect(root(container).getAttribute('data-face')).toBe('');
        expect(root(container).classList).toContain('ps-[3px]');
        expect(part(container, 'presence-chip-face')!.getAttribute('aria-hidden')).toBe('true');
        expect(part(container, 'presence-chip-separator')!.getAttribute('aria-hidden')).toBe(
            'true',
        );
        expect(read(container)).toBe('Nadia Kraus Away until 15:00');
        // The density rule reads the chip's direct children by their slots.
        const children = [...root(container).children].map((child) =>
            child.getAttribute('data-slot'),
        );
        expect(children.slice(0, 5)).toEqual([
            'presence-chip-lead-dot',
            'presence-chip-face',
            'presence-chip-name',
            'presence-chip-separator',
            'presence-chip-dot',
        ]);
    });

    it('truncates the name and keeps the dot, the word and the time whole', () => {
        const long = 'Maximiliane Theodora von Hohenberg-Ellwangen';
        const container = draw({ presence: 'busy', name: long, until: '14:30' });
        const name = part(container, 'presence-chip-name')!;
        expect(name.classList).toContain('min-w-0');
        expect(name.classList).toContain('truncate');
        for (const slot of ['presence-chip-dot', 'presence-chip-word', 'presence-chip-until']) {
            expect(part(container, slot)!.classList).toContain('shrink-0');
        }
        expect(root(container).classList).toContain('max-w-full');
    });

    it('draws the lead dot for the folded face form only, hidden until a table folds it', () => {
        expect(part(draw({ name: 'Finn' }), 'presence-chip-lead-dot')!.classList).toContain(
            'hidden',
        );
        expect(part(draw(), 'presence-chip-lead-dot')).toBeNull();
        expect(
            part(draw({ name: 'Finn', presence: 'hidden' }), 'presence-chip-lead-dot'),
        ).toBeNull();
    });

    it('draws a non-Latin and a one-word name', () => {
        expect(read(draw({ name: 'Ωmega', presence: 'busy' }))).toBe('Ωmega Busy');
    });

    it('draws the plain form for a blank name', () => {
        const container = draw({ name: '  ', presence: 'busy' });
        expect(root(container).hasAttribute('data-face')).toBe(false);
        expect(part(container, 'presence-chip-face')).toBeNull();
        expect(read(container)).toBe('Busy');
    });

    it('is not focusable without a title', () => {
        const chip = root(draw({ presence: 'busy' }));
        expect(chip.hasAttribute('tabindex')).toBe(false);
        expect(chip.hasAttribute('role')).toBe(false);
        expect(chip.className).not.toContain('focus-visible');
    });

    it('with a title is one tab stop whose tooltip describes it', () => {
        vi.useFakeTimers();
        const container = draw({ presence: 'busy', title: 'Set at 09:12 by Nadia' });
        const chip = root(container);
        expect(chip.getAttribute('tabindex')).toBe('0');
        for (const name of PRESENCE_CHIP_FOCUS.split(' ')) expect(chip.classList).toContain(name);
        expect(container.querySelectorAll('[tabindex]')).toHaveLength(1);
        act(() => {
            chip.focus();
            fireEvent.focus(chip);
        });
        act(() => vi.advanceTimersByTime(1000));
        const id = chip.getAttribute('aria-describedby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toContain('Set at 09:12 by Nadia');
    });

    it('lets a consumer class win and passes attributes on', () => {
        const chip = root(draw({ className: 'text-sm', id: 'lead' }));
        expect(chip.classList).toContain('text-sm');
        expect(chip.classList).not.toContain('text-xs');
        expect(chip.id).toBe('lead');
    });
});

describe('PresenceChip types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no tabindex, which it writes over a consumer's", () => {
        const container = render(
            // @ts-expect-error — the chip writes its own `tabindex`, `0` with a title and none without one
            <PresenceChip presence="busy" tabIndex={-1} />,
        ).container;
        expect(root(container).hasAttribute('tabindex')).toBe(false);
    });
});
