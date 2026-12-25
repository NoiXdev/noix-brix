import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetToneColourForTests } from '../../lib/toneColour';
import { colourToneClasses, stateToneDotClasses } from '../badge';
import { STATUS_DOT_HOLLOW, STATUS_DOT_HOLLOW_XL } from './statusDotClasses';
import StatusDot from './StatusDot.vue';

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
    const wrapper = mount(StatusDot, {
        props: { label: 'Server', ...props } as never,
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}
const part = (wrapper: VueWrapper, slot: string) => wrapper.get(`[data-slot="${slot}"]`);

describe('StatusDot', () => {
    it('draws a dot, a label and a hidden word when fine', () => {
        const wrapper = draw({ tone: 'success' });
        expect(part(wrapper, 'status-dot-label').text()).toBe('Server');
        const state = part(wrapper, 'status-dot-state');
        expect(state.text()).toBe('reachable');
        expect(state.classes()).toContain('sr-only');
        expect(part(wrapper, 'status-dot-dot').classes()).toContain(stateToneDotClasses.success);
        expect(part(wrapper, 'status-dot').attributes('data-tone')).toBe('success');
    });

    it('prints the state word when not fine', () => {
        const state = part(draw({ tone: 'warning' }), 'status-dot-state');
        expect(state.text()).toBe('slow');
        expect(state.classes()).toContain('font-semibold');
        expect(state.classes()).not.toContain('sr-only');
        expect(part(draw({ tone: 'danger' }), 'status-dot-state').text()).toBe('down');
        expect(part(draw({ tone: 'info' }), 'status-dot-state').text()).toBe('active');
    });

    it("takes the caller's word", () => {
        expect(part(draw({ tone: 'danger', state: 'offline' }), 'status-dot-state').text()).toBe(
            'offline',
        );
    });

    it('draws unknown hollow', () => {
        const wrapper = draw({ tone: 'neutral' });
        const dot = part(wrapper, 'status-dot-dot');
        expect(dot.classes()).toContain('bg-transparent');
        expect(dot.classes()).toContain('shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]');
        expect(dot.classes()).not.toContain(stateToneDotClasses.neutral);
        expect(part(wrapper, 'status-dot-state').text()).toBe('unknown');
    });

    it('defaults to neutral', () => {
        const wrapper = draw({});
        expect(part(wrapper, 'status-dot').attributes('data-tone')).toBe('neutral');
        expect(part(wrapper, 'status-dot-state').text()).toBe('unknown');
    });

    it('hides the dot from assistive technology', () => {
        expect(part(draw({ tone: 'success' }), 'status-dot-dot').attributes('aria-hidden')).toBe(
            'true',
        );
    });

    it('is not focusable without a title', () => {
        const root = part(draw({ tone: 'success' }), 'status-dot');
        expect(root.attributes('tabindex')).toBeUndefined();
        expect(root.attributes('role')).toBeUndefined();
    });

    it('becomes a tooltip trigger with a title', async () => {
        vi.useFakeTimers();
        const wrapper = draw({ tone: 'success', title: 'Checked 12 s ago' });
        const root = part(wrapper, 'status-dot');
        expect(root.attributes('tabindex')).toBe('0');
        expect(root.classes()).toContain('focus-visible:ring-2');
        await root.trigger('focus');
        vi.advanceTimersByTime(1000);
        await flushPromises();
        const id = root.attributes('aria-describedby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toContain('Checked 12 s ago');
    });

    it('is smaller at sm', () => {
        const dot = part(draw({ tone: 'success', size: 'sm' }), 'status-dot-dot');
        expect(dot.classes()).toContain('size-1.5');
        expect(dot.classes()).not.toContain('size-[7px]');
    });

    it('merges a consumer class', () => {
        const root = part(draw({ tone: 'success' }, { class: 'text-xs' }), 'status-dot');
        expect(root.classes()).toContain('text-xs');
        expect(root.classes()).toContain('inline-flex');
    });

    it('draws no animation, so reduced motion has nothing to stop', () => {
        for (const tone of ['success', 'warning', 'danger', 'neutral', 'info'])
            expect(draw({ tone }).html()).not.toMatch(/animate-|transition/);
    });

    it('is 10px at lg', () => {
        const dot = part(draw({ tone: 'success', size: 'lg' }), 'status-dot-dot');
        expect(dot.classes()).toContain('size-2.5');
        expect(dot.classes()).not.toContain('size-[7px]');
    });

    it('is 20px at xl, in every form, and the ring is 2px wide', () => {
        const sized = (props: Record<string, unknown>) =>
            part(draw({ size: 'xl', bare: true, ...props }), 'status-dot-dot');
        for (const tone of ['success', 'warning', 'danger', 'info'] as const) {
            const dot = sized({ tone });
            expect(dot.classes()).toContain('size-5');
            expect(dot.classes()).not.toContain('size-[7px]');
            expect(dot.classes()).toContain(stateToneDotClasses[tone]);
        }
        const colour = sized({ tone: { colour: '#c2410c' } });
        expect(colour.classes()).toContain('size-5');
        expect(colour.classes()).not.toContain('bg-transparent');
        const hollow = sized({ tone: 'neutral' });
        expect(hollow.classes()).toContain('size-5');
        for (const cls of STATUS_DOT_HOLLOW_XL.split(' ')) expect(hollow.classes()).toContain(cls);
        expect(hollow.classes()).not.toContain(STATUS_DOT_HOLLOW.split(' ')[1]);
        expect(STATUS_DOT_HOLLOW_XL).toContain('2px');
        // Below xl the ring stays 1.5px.
        expect(sized({ tone: 'neutral', size: 'lg' }).classes()).toContain(
            STATUS_DOT_HOLLOW.split(' ')[1],
        );
        // A decorative colour dot takes the size too.
        const decorative = part(
            draw({ size: 'xl', decorative: true, tone: { colour: '#c2410c' } }),
            'status-dot-dot',
        );
        expect(decorative.classes()).toContain('size-5');
    });
});

describe('StatusDot, bare', () => {
    const WORDS = {
        success: 'reachable',
        warning: 'slow',
        danger: 'down',
        neutral: 'unknown',
        info: 'active',
    } as const;

    it('is an image named by the state word of each tone', () => {
        for (const [tone, word] of Object.entries(WORDS)) {
            const root = part(draw({ tone, bare: true }), 'status-dot');
            expect(root.attributes('role')).toBe('img');
            expect(root.attributes('aria-label')).toBe(word);
            expect(root.attributes('data-tone')).toBe(tone);
            expect(root.attributes('data-bare')).toBe('');
        }
    });

    it("is named by the caller's word, trimmed", () => {
        const root = part(draw({ tone: 'danger', state: '  overdue ', bare: true }), 'status-dot');
        expect(root.attributes('aria-label')).toBe('overdue');
    });

    it('falls back to the contract word for a blank state', () => {
        for (const state of ['', '   ']) {
            const root = part(draw({ tone: 'danger', state, bare: true }), 'status-dot');
            expect(root.attributes('aria-label')).toBe('down');
        }
    });

    it('prints no label and no state word, and ignores the label', () => {
        const wrapper = draw({ tone: 'warning', bare: true });
        expect(wrapper.find('[data-slot="status-dot-label"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="status-dot-state"]').exists()).toBe(false);
        expect(part(wrapper, 'status-dot').text()).toBe('');
        expect(part(wrapper, 'status-dot-dot').attributes('aria-hidden')).toBe('true');
    });

    it('draws without a label', () => {
        const wrapper = mount(StatusDot, {
            props: { tone: 'success', bare: true },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        expect(part(wrapper, 'status-dot').attributes('aria-label')).toBe('reachable');
    });

    it('is no tab stop, and its tooltip names it with the state word', () => {
        const root = part(draw({ tone: 'warning', bare: true }), 'status-dot');
        expect(root.attributes('tabindex')).toBeUndefined();
        expect(root.classes()).not.toContain('focus-visible:ring-2');
        expect(root.attributes('aria-describedby')).toBeUndefined();
        const id = root.attributes('aria-labelledby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toBe('slow');
    });

    it('with a title is a tab stop whose tooltip describes it, and keeps its name', async () => {
        vi.useFakeTimers();
        const wrapper = draw({ tone: 'danger', bare: true, title: 'Checked 12 s ago' });
        const root = part(wrapper, 'status-dot');
        expect(root.attributes('tabindex')).toBe('0');
        expect(root.classes()).toContain('focus-visible:ring-2');
        expect(root.attributes('role')).toBe('img');
        expect(root.attributes('aria-label')).toBe('down');
        expect(root.attributes('aria-labelledby')).toBeUndefined();
        await root.trigger('focus');
        vi.advanceTimersByTime(1000);
        await flushPromises();
        const id = root.attributes('aria-describedby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toContain('Checked 12 s ago');
    });

    it('keeps the hollow ring for the unknown state', () => {
        const dot = part(draw({ tone: 'neutral', bare: true }), 'status-dot-dot');
        expect(dot.classes()).toContain('bg-transparent');
        expect(dot.classes()).toContain('shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]');
    });

    it('takes the sizes', () => {
        expect(part(draw({ bare: true, size: 'lg' }), 'status-dot-dot').classes()).toContain(
            'size-2.5',
        );
        expect(part(draw({ bare: true, size: 'sm' }), 'status-dot-dot').classes()).toContain(
            'size-1.5',
        );
    });
});

describe('StatusDot, decorative', () => {
    it('is hidden, with no role, no name and no tab stop', () => {
        const wrapper = draw({ tone: 'danger', decorative: true });
        const root = part(wrapper, 'status-dot');
        expect(root.attributes('aria-hidden')).toBe('true');
        expect(root.attributes('role')).toBeUndefined();
        expect(root.attributes('aria-label')).toBeUndefined();
        expect(root.attributes('aria-labelledby')).toBeUndefined();
        expect(root.attributes('tabindex')).toBeUndefined();
        expect(root.attributes('data-bare')).toBe('');
        expect(wrapper.find('[data-slot="status-dot-label"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="status-dot-state"]').exists()).toBe(false);
    });

    it('ignores a title: no tooltip trigger', () => {
        const wrapper = draw({ tone: 'danger', decorative: true, bare: true, title: 'Detail' });
        const root = part(wrapper, 'status-dot');
        expect(root.attributes('tabindex')).toBeUndefined();
        expect(root.attributes('data-state')).toBeUndefined();
        expect(root.attributes('aria-describedby')).toBeUndefined();
        expect(root.attributes('aria-labelledby')).toBeUndefined();
        expect(root.classes()).not.toContain('focus-visible:ring-2');
        expect(document.querySelector('[data-slot="tooltip-name"]')).toBeNull();
    });
});

describe('StatusDot, colour tone', () => {
    let warn: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
        resetToneColourForTests();
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => {
        warn.mockRestore();
        vi.unstubAllEnvs();
    });

    const BAY = { colour: '#2563eb' };
    const derived = toneFromColour(BAY.colour, { grounds: toneGrounds() });
    const fill = (dot: ReturnType<typeof part>) => {
        for (const cls of colourToneClasses.dot.split(' ')) expect(dot.classes()).toContain(cls);
        const style = dot.attributes('style') ?? '';
        expect(style).toContain(`--brix-tone-mark: ${derived.light.mark}`);
        expect(style).toContain(`--brix-tone-mark-dark: ${derived.dark.mark}`);
        expect(style).toContain(`--brix-tone-wash: ${derived.wash}`);
        expect(style).toContain(`--brix-tone-ink: ${derived.light.ink}`);
        expect(style).toContain(`--brix-tone-ink-dark: ${derived.dark.ink}`);
    };

    it('fills the dot with the derived mark and prints the label alone', () => {
        const wrapper = draw({ label: 'Bay 1', tone: BAY });
        const root = part(wrapper, 'status-dot');
        expect(root.attributes('data-tone')).toBe('colour');
        expect(root.attributes('style')).toBeUndefined();
        fill(part(wrapper, 'status-dot-dot'));
        expect(part(wrapper, 'status-dot-dot').classes()).not.toContain('bg-transparent');
        expect(part(wrapper, 'status-dot-label').text()).toBe('Bay 1');
        expect(wrapper.find('[data-slot="status-dot-state"]').exists()).toBe(false);
        expect(root.text()).toBe('Bay 1');
        expect(warn).not.toHaveBeenCalled();
    });

    it('takes a derived tone as given', () => {
        const wrapper = draw({ label: 'Bay 1', tone: derived });
        expect(part(wrapper, 'status-dot').attributes('data-tone')).toBe('colour');
        fill(part(wrapper, 'status-dot-dot'));
    });

    it('says no state word, even when given one', () => {
        const wrapper = draw({ label: 'Bay 1', tone: BAY, state: 'down' });
        expect(wrapper.find('[data-slot="status-dot-state"]').exists()).toBe(false);
        expect(part(wrapper, 'status-dot').text()).toBe('Bay 1');
    });

    it('bare, is an image named by the label, which its tooltip shows', () => {
        const root = part(draw({ label: '  Bay 1 ', tone: BAY, bare: true }), 'status-dot');
        expect(root.attributes('role')).toBe('img');
        expect(root.attributes('aria-label')).toBe('Bay 1');
        expect(root.attributes('data-tone')).toBe('colour');
        expect(root.text()).toBe('');
        const id = root.attributes('aria-labelledby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toBe('Bay 1');
    });

    it('decorative, is hidden and filled', () => {
        const wrapper = mount(StatusDot, {
            props: { tone: BAY, decorative: true },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        const root = part(wrapper, 'status-dot');
        expect(root.attributes('aria-hidden')).toBe('true');
        expect(root.attributes('data-tone')).toBe('colour');
        fill(part(wrapper, 'status-dot-dot'));
        expect(warn).not.toHaveBeenCalled();
    });

    it('is always filled at every size', () => {
        for (const size of ['sm', 'default', 'lg']) {
            const dot = part(
                draw({ label: 'Bay 1', tone: BAY, size, bare: true }),
                'status-dot-dot',
            );
            expect(dot.classes()).not.toContain('bg-transparent');
            for (const cls of colourToneClasses.dot.split(' '))
                expect(dot.classes()).toContain(cls);
        }
    });

    it('says a missing or blank label in development, and draws with no name', () => {
        for (const label of [undefined, '  ']) {
            warn.mockClear();
            const root = part(draw({ label, tone: BAY, bare: true }), 'status-dot');
            expect(root.attributes('role')).toBe('img');
            expect(root.attributes('aria-label')).toBeUndefined();
            expect(root.attributes('aria-labelledby')).toBeUndefined();
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]![0])).toContain('[brix] StatusDot');
        }
    });

    it('says a missing label once per dot, however often it changes', async () => {
        const wrapper = draw({ label: undefined, tone: BAY, bare: true });
        await wrapper.setProps({ label: '  ' });
        await wrapper.setProps({ size: 'lg' });
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('says nothing about a missing label in production', () => {
        vi.stubEnv('NODE_ENV', 'production');
        draw({ label: undefined, tone: BAY, bare: true });
        expect(warn).not.toHaveBeenCalled();
    });

    it('draws a refused colour as the hollow ring, keeps the words, and says it once', () => {
        const wrapper = draw({ label: 'Bay 1', tone: { colour: 'rgb(0 0 0 / 50%)' } });
        draw({ label: 'Bay 2', tone: { colour: 'rgb(0 0 0 / 50%)' } });
        const root = part(wrapper, 'status-dot');
        expect(root.attributes('data-tone')).toBe('neutral');
        const dot = part(wrapper, 'status-dot-dot');
        for (const cls of STATUS_DOT_HOLLOW.split(' ')) expect(dot.classes()).toContain(cls);
        expect(dot.attributes('style')).toBeUndefined();
        expect(wrapper.find('[data-slot="status-dot-state"]').exists()).toBe(false);
        expect(root.text()).toBe('Bay 1');
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toBe(
            '[brix] StatusDot: the tone colour "rgb(0 0 0 / 50%)" was not used: it is ' +
                'translucent, and a tone is derived from an opaque colour. The dot is drawn as the ' +
                "unknown state's hollow ring.",
        );
    });

    it('draws a pair as the unknown state and says it', () => {
        const wrapper = draw({ tone: { wash: '--a', ink: '--b' } });
        expect(part(wrapper, 'status-dot').attributes('data-tone')).toBe('neutral');
        expect(part(wrapper, 'status-dot-state').text()).toBe('unknown');
        expect(warn).toHaveBeenCalledTimes(1);
    });
});
