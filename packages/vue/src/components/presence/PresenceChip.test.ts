import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stateToneDotClasses } from '../badge';
import { STATUS_DOT_HOLLOW } from '../status-dot/statusDotClasses';
import PresenceChip from './PresenceChip.vue';
import { PRESENCE_CHIP_FOCUS } from './presenceClasses';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown>, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(PresenceChip, {
        props: { presence: 'available', ...props } as never,
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}
const root = (wrapper: VueWrapper) => wrapper.get('[data-slot="presence-chip"]');
const part = (wrapper: VueWrapper, slot: string) => wrapper.find(`[data-slot="${slot}"]`);
/** What a screen reader reads: the text of every part not hidden from it. */
const read = (wrapper: VueWrapper) => {
    const clone = root(wrapper).element.cloneNode(true) as HTMLElement;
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
    ])('prints %s with its dot', (presence, word, tone) => {
        const wrapper = draw({ presence });
        expect(part(wrapper, 'presence-chip-word').text()).toBe(word);
        const dot = part(wrapper, 'presence-chip-dot');
        expect(dot.classes()).toEqual(expect.arrayContaining(tone.split(' ')));
        expect(dot.attributes('aria-hidden')).toBe('true');
    });

    it('reads the word, the time and the hand-set mark in order', () => {
        const wrapper = draw({ presence: 'busy', until: '14:30', manual: true });
        expect(read(wrapper)).toBe('Busy until 14:30, set by hand');
        expect(part(wrapper, 'presence-chip-manual').classes()).toContain('sr-only');
        expect(part(wrapper, 'presence-chip-glyph').exists()).toBe(true);
    });

    it('prints hidden with a crossed eye and no dot, time or pencil', () => {
        const wrapper = draw({ presence: 'hidden', until: '14:30', manual: true });
        expect(read(wrapper)).toBe('Status hidden');
        expect(part(wrapper, 'presence-chip-dot').exists()).toBe(false);
        expect(part(wrapper, 'presence-chip-until').exists()).toBe(false);
        expect(part(wrapper, 'presence-chip-manual').exists()).toBe(false);
        expect(part(wrapper, 'presence-chip-glyph').exists()).toBe(true);
    });

    it("takes the caller's word and draws an unknown presence as unknown", () => {
        expect(read(draw({ presence: 'busy', state: 'On a call' }))).toBe('On a call');
        const stray = draw({ presence: 'lunch' });
        expect(root(stray).attributes('data-presence')).toBe('unknown');
        expect(read(stray)).toBe('Unknown');
    });

    it('draws the face form: a hidden face, the name, a hidden separator, then the state', () => {
        const wrapper = draw({ presence: 'away', name: 'Nadia Kraus', until: '15:00' });
        expect(root(wrapper).attributes('data-face')).toBe('');
        expect(root(wrapper).classes()).toContain('ps-[3px]');
        expect(part(wrapper, 'presence-chip-face').attributes('aria-hidden')).toBe('true');
        expect(part(wrapper, 'presence-chip-separator').attributes('aria-hidden')).toBe('true');
        expect(read(wrapper)).toBe('Nadia Kraus Away until 15:00');
    });

    it('truncates the name and keeps the dot, the word and the time whole', () => {
        const long = 'Maximiliane Theodora von Hohenberg-Ellwangen';
        const wrapper = draw({ presence: 'busy', name: long, until: '14:30' });
        expect(part(wrapper, 'presence-chip-name').classes()).toEqual(
            expect.arrayContaining(['min-w-0', 'truncate']),
        );
        for (const slot of ['presence-chip-dot', 'presence-chip-word', 'presence-chip-until']) {
            expect(part(wrapper, slot).classes()).toContain('shrink-0');
        }
        expect(root(wrapper).classes()).toContain('max-w-full');
    });

    it('draws the lead dot for the folded face form only, hidden until a table folds it', () => {
        expect(part(draw({ name: 'Finn' }), 'presence-chip-lead-dot').classes()).toContain(
            'hidden',
        );
        expect(part(draw({}), 'presence-chip-lead-dot').exists()).toBe(false);
        expect(
            part(draw({ name: 'Finn', presence: 'hidden' }), 'presence-chip-lead-dot').exists(),
        ).toBe(false);
    });

    it('draws a non-Latin and a one-word name', () => {
        expect(read(draw({ name: 'Ωmega', presence: 'busy' }))).toBe('Ωmega Busy');
    });

    it('draws the plain form for a blank name', () => {
        const wrapper = draw({ name: '  ', presence: 'busy' });
        expect(root(wrapper).attributes('data-face')).toBeUndefined();
        expect(part(wrapper, 'presence-chip-face').exists()).toBe(false);
        expect(read(wrapper)).toBe('Busy');
    });

    it('is not focusable without a title', () => {
        const chip = root(draw({ presence: 'busy' }));
        expect(chip.attributes('tabindex')).toBeUndefined();
        expect(chip.attributes('role')).toBeUndefined();
        expect(chip.attributes('class')).not.toContain('focus-visible');
    });

    it('with a title is one tab stop whose tooltip describes it', async () => {
        vi.useFakeTimers();
        const wrapper = draw({ presence: 'busy', title: 'Set at 09:12 by Nadia' });
        const chip = root(wrapper);
        expect(chip.attributes('tabindex')).toBe('0');
        expect(chip.classes()).toEqual(expect.arrayContaining(PRESENCE_CHIP_FOCUS.split(' ')));
        expect(wrapper.findAll('[tabindex]')).toHaveLength(1);
        await chip.trigger('focus');
        vi.advanceTimersByTime(1000);
        await flushPromises();
        const id = chip.attributes('aria-describedby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toContain('Set at 09:12 by Nadia');
    });

    it('lets a consumer class win and passes attributes on', () => {
        const chip = root(draw({}, { class: 'text-sm', id: 'lead' }));
        expect(chip.classes()).toContain('text-sm');
        expect(chip.classes()).not.toContain('text-xs');
        expect(chip.attributes('id')).toBe('lead');
    });
});

describe('PresenceChip types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no tabindex, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof PresenceChip>['$props']>[] = [
            // @ts-expect-error — the chip writes its own `tabindex`, `0` with a title and none without one
            { tabindex: -1 },
        ];
        expect(written).toHaveLength(1);
    });
});
