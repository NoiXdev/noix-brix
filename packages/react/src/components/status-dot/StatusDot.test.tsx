import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { resetToneColourForTests } from '../../lib/toneColour';
import { colourToneClasses, stateToneDotClasses, type ColourTone } from '../badge';
import { STATUS_DOT_HOLLOW, STATUS_DOT_HOLLOW_XL } from './statusDotClasses';
import { StatusDot, type StatusDotProps, type StatusDotTone } from './StatusDot';

installDomShims();
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

function draw(props: Partial<StatusDotProps> = {}) {
    return render(<StatusDot label="Server" {...(props as StatusDotProps)} />).container;
}
const part = (root: Element, slot: string) =>
    root.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!;

describe('StatusDot', () => {
    it('draws a dot, a label and a hidden word when fine', () => {
        const root = draw({ tone: 'success' });
        expect(part(root, 'status-dot-label').textContent).toBe('Server');
        const state = part(root, 'status-dot-state');
        expect(state.textContent!.trim()).toBe('reachable');
        expect(state.classList).toContain('sr-only');
        expect(part(root, 'status-dot-dot').classList).toContain(stateToneDotClasses.success);
        expect(part(root, 'status-dot').dataset.tone).toBe('success');
    });

    it('prints the state word when not fine', () => {
        const state = part(draw({ tone: 'warning' }), 'status-dot-state');
        expect(state.textContent!.trim()).toBe('slow');
        expect(state.classList).toContain('font-semibold');
        expect(state.classList).not.toContain('sr-only');
        expect(part(draw({ tone: 'danger' }), 'status-dot-state').textContent!.trim()).toBe('down');
        expect(part(draw({ tone: 'info' }), 'status-dot-state').textContent!.trim()).toBe('active');
    });

    it("takes the caller's word", () => {
        const state = part(draw({ tone: 'danger', state: 'offline' }), 'status-dot-state');
        expect(state.textContent!.trim()).toBe('offline');
    });

    it('draws unknown hollow', () => {
        const root = draw({ tone: 'neutral' });
        const dot = part(root, 'status-dot-dot');
        expect(dot.classList).toContain('bg-transparent');
        expect(dot.classList).toContain('shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]');
        expect(dot.classList).not.toContain(stateToneDotClasses.neutral);
        expect(part(root, 'status-dot-state').textContent!.trim()).toBe('unknown');
    });

    it('defaults to neutral', () => {
        const root = draw();
        expect(part(root, 'status-dot').dataset.tone).toBe('neutral');
        expect(part(root, 'status-dot-state').textContent!.trim()).toBe('unknown');
    });

    it('hides the dot from assistive technology', () => {
        expect(part(draw({ tone: 'success' }), 'status-dot-dot').getAttribute('aria-hidden')).toBe(
            'true',
        );
    });

    it('is not focusable without a title', () => {
        const root = part(draw({ tone: 'success' }), 'status-dot');
        expect(root.hasAttribute('tabindex')).toBe(false);
        expect(root.hasAttribute('role')).toBe(false);
    });

    it('becomes a tooltip trigger with a title', () => {
        vi.useFakeTimers();
        const root = part(draw({ tone: 'success', title: 'Checked 12 s ago' }), 'status-dot');
        expect(root.getAttribute('tabindex')).toBe('0');
        expect(root.classList).toContain('focus-visible:ring-2');
        act(() => {
            root.focus();
            fireEvent.focus(root);
        });
        act(() => vi.advanceTimersByTime(1000));
        const id = root.getAttribute('aria-describedby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toContain('Checked 12 s ago');
    });

    it('is smaller at sm', () => {
        const dot = part(draw({ tone: 'success', size: 'sm' }), 'status-dot-dot');
        expect(dot.classList).toContain('size-1.5');
        expect(dot.classList).not.toContain('size-[7px]');
    });

    it('merges a consumer class', () => {
        const root = part(draw({ tone: 'success', className: 'text-xs' }), 'status-dot');
        expect(root.classList).toContain('text-xs');
        expect(root.classList).toContain('inline-flex');
    });

    it('draws no animation, so reduced motion has nothing to stop', () => {
        for (const tone of ['success', 'warning', 'danger', 'neutral', 'info'] as const)
            expect(draw({ tone }).innerHTML).not.toMatch(/animate-|transition/);
    });

    it('is 10px at lg', () => {
        const dot = part(draw({ tone: 'success', size: 'lg' }), 'status-dot-dot');
        expect(dot.classList).toContain('size-2.5');
        expect(dot.classList).not.toContain('size-[7px]');
    });

    it('is 20px at xl, in every form, and the ring is 2px wide', () => {
        const sized = (props: Partial<StatusDotProps>) =>
            part(draw({ size: 'xl', bare: true, ...props } as StatusDotProps), 'status-dot-dot');
        for (const tone of ['success', 'warning', 'danger', 'info'] as const) {
            const dot = sized({ tone });
            expect(dot.classList).toContain('size-5');
            expect(dot.classList).not.toContain('size-[7px]');
            expect(dot.classList).toContain(stateToneDotClasses[tone]);
        }
        const colour = sized({ tone: { colour: '#c2410c' } });
        expect(colour.classList).toContain('size-5');
        expect(colour.classList).not.toContain('bg-transparent');
        const hollow = sized({ tone: 'neutral' });
        expect(hollow.classList).toContain('size-5');
        for (const cls of STATUS_DOT_HOLLOW_XL.split(' ')) expect(hollow.classList).toContain(cls);
        expect(hollow.classList).not.toContain(STATUS_DOT_HOLLOW.split(' ')[1]);
        expect(STATUS_DOT_HOLLOW_XL).toContain('2px');
        // Below xl the ring stays 1.5px.
        expect(sized({ tone: 'neutral', size: 'lg' }).classList).toContain(
            STATUS_DOT_HOLLOW.split(' ')[1],
        );
        const decorative = part(
            draw({ size: 'xl', decorative: true, tone: { colour: '#c2410c' } }),
            'status-dot-dot',
        );
        expect(decorative.classList).toContain('size-5');
    });
});

function bare(props: Partial<StatusDotProps> = {}) {
    return render(<StatusDot bare {...(props as object)} />).container;
}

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
            const root = part(bare({ tone: tone as keyof typeof WORDS }), 'status-dot');
            expect(root.getAttribute('role')).toBe('img');
            expect(root.getAttribute('aria-label')).toBe(word);
            expect(root.dataset.tone).toBe(tone);
            expect(root.getAttribute('data-bare')).toBe('');
        }
    });

    it("is named by the caller's word, trimmed", () => {
        const root = part(bare({ tone: 'danger', state: '  overdue ' }), 'status-dot');
        expect(root.getAttribute('aria-label')).toBe('overdue');
    });

    it('falls back to the contract word for a blank state', () => {
        for (const state of ['', '   ']) {
            const root = part(bare({ tone: 'danger', state }), 'status-dot');
            expect(root.getAttribute('aria-label')).toBe('down');
        }
    });

    it('prints no label and no state word, and ignores the label', () => {
        const root = render(<StatusDot bare label="Server" tone="warning" />).container;
        expect(root.querySelector('[data-slot="status-dot-label"]')).toBeNull();
        expect(root.querySelector('[data-slot="status-dot-state"]')).toBeNull();
        expect(part(root, 'status-dot').textContent).toBe('');
        expect(part(root, 'status-dot-dot').getAttribute('aria-hidden')).toBe('true');
    });

    it('is no tab stop, and its tooltip names it with the state word', () => {
        const root = part(bare({ tone: 'warning' }), 'status-dot');
        expect(root.hasAttribute('tabindex')).toBe(false);
        expect(root.classList).not.toContain('focus-visible:ring-2');
        expect(root.hasAttribute('aria-describedby')).toBe(false);
        const id = root.getAttribute('aria-labelledby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toBe('slow');
    });

    it('with a title is a tab stop whose tooltip describes it, and keeps its name', () => {
        vi.useFakeTimers();
        const root = part(bare({ tone: 'danger', title: 'Checked 12 s ago' }), 'status-dot');
        expect(root.getAttribute('tabindex')).toBe('0');
        expect(root.classList).toContain('focus-visible:ring-2');
        expect(root.getAttribute('role')).toBe('img');
        expect(root.getAttribute('aria-label')).toBe('down');
        expect(root.hasAttribute('aria-labelledby')).toBe(false);
        act(() => {
            root.focus();
            fireEvent.focus(root);
        });
        act(() => vi.advanceTimersByTime(1000));
        const id = root.getAttribute('aria-describedby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toContain('Checked 12 s ago');
    });

    it('keeps the hollow ring for the unknown state', () => {
        const dot = part(bare({ tone: 'neutral' }), 'status-dot-dot');
        expect(dot.classList).toContain('bg-transparent');
        expect(dot.classList).toContain('shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]');
    });

    it('takes the sizes', () => {
        expect(part(bare({ size: 'lg' }), 'status-dot-dot').classList).toContain('size-2.5');
        expect(part(bare({ size: 'sm' }), 'status-dot-dot').classList).toContain('size-1.5');
    });
});

describe('StatusDot, decorative', () => {
    it('is hidden, with no role, no name and no tab stop', () => {
        const root = render(<StatusDot decorative tone="danger" />).container;
        const dot = part(root, 'status-dot');
        expect(dot.getAttribute('aria-hidden')).toBe('true');
        expect(dot.hasAttribute('role')).toBe(false);
        expect(dot.hasAttribute('aria-label')).toBe(false);
        expect(dot.hasAttribute('aria-labelledby')).toBe(false);
        expect(dot.hasAttribute('tabindex')).toBe(false);
        expect(dot.getAttribute('data-bare')).toBe('');
        expect(root.querySelector('[data-slot="status-dot-label"]')).toBeNull();
        expect(root.querySelector('[data-slot="status-dot-state"]')).toBeNull();
    });

    it('ignores a title: no tooltip trigger', () => {
        const root = render(<StatusDot decorative bare tone="danger" title="Detail" />).container;
        const dot = part(root, 'status-dot');
        expect(dot.hasAttribute('tabindex')).toBe(false);
        expect(dot.hasAttribute('data-state')).toBe(false);
        expect(dot.hasAttribute('aria-describedby')).toBe(false);
        expect(dot.hasAttribute('aria-labelledby')).toBe(false);
        expect(dot.classList).not.toContain('focus-visible:ring-2');
        expect(document.querySelector('[data-slot="tooltip-name"]')).toBeNull();
    });
});

describe('StatusDot, colour tone', () => {
    let warn: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
        resetToneColourForTests();
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => warn.mockRestore());

    const BAY = { colour: '#2563eb' };
    const derived = toneFromColour(BAY.colour, { grounds: toneGrounds() });
    const fill = (dot: HTMLElement) => {
        for (const cls of colourToneClasses.dot.split(' ')) expect(dot.classList).toContain(cls);
        expect(dot.style.getPropertyValue('--brix-tone-mark')).toBe(derived.light.mark);
        expect(dot.style.getPropertyValue('--brix-tone-mark-dark')).toBe(derived.dark.mark);
        expect(dot.style.getPropertyValue('--brix-tone-wash')).toBe(derived.wash);
        expect(dot.style.getPropertyValue('--brix-tone-ink')).toBe(derived.light.ink);
        expect(dot.style.getPropertyValue('--brix-tone-ink-dark')).toBe(derived.dark.ink);
    };

    it('fills the dot with the derived mark and prints the label alone', () => {
        const root = render(<StatusDot label="Bay 1" tone={BAY} />).container;
        const item = part(root, 'status-dot');
        expect(item.dataset.tone).toBe('colour');
        expect(item.hasAttribute('style')).toBe(false);
        fill(part(root, 'status-dot-dot'));
        expect(part(root, 'status-dot-dot').classList).not.toContain('bg-transparent');
        expect(part(root, 'status-dot-label').textContent).toBe('Bay 1');
        expect(root.querySelector('[data-slot="status-dot-state"]')).toBeNull();
        expect(item.textContent).toBe('Bay 1');
        expect(warn).not.toHaveBeenCalled();
    });

    it('takes a derived tone as given', () => {
        const root = render(<StatusDot label="Bay 1" tone={derived} />).container;
        expect(part(root, 'status-dot').dataset.tone).toBe('colour');
        fill(part(root, 'status-dot-dot'));
    });

    it('bare, is an image named by the label, which its tooltip shows', () => {
        const root = render(<StatusDot label="  Bay 1 " tone={BAY} bare />).container;
        const item = part(root, 'status-dot');
        expect(item.getAttribute('role')).toBe('img');
        expect(item.getAttribute('aria-label')).toBe('Bay 1');
        expect(item.dataset.tone).toBe('colour');
        expect(item.textContent).toBe('');
        const id = item.getAttribute('aria-labelledby');
        expect(id).toBeTruthy();
        expect(document.getElementById(id!)?.textContent).toBe('Bay 1');
    });

    it('decorative, is hidden and filled, with no label', () => {
        const root = render(<StatusDot tone={BAY} decorative />).container;
        const item = part(root, 'status-dot');
        expect(item.getAttribute('aria-hidden')).toBe('true');
        expect(item.dataset.tone).toBe('colour');
        fill(part(root, 'status-dot-dot'));
    });

    it('is always filled at every size', () => {
        for (const size of ['sm', 'default', 'lg'] as const) {
            const root = render(<StatusDot label="Bay 1" tone={BAY} size={size} bare />).container;
            const dot = part(root, 'status-dot-dot');
            expect(dot.classList).not.toContain('bg-transparent');
            for (const cls of colourToneClasses.dot.split(' '))
                expect(dot.classList).toContain(cls);
        }
    });

    it('draws a blank label with no name', () => {
        const item = part(render(<StatusDot label="  " tone={BAY} bare />).container, 'status-dot');
        expect(item.getAttribute('role')).toBe('img');
        expect(item.hasAttribute('aria-label')).toBe(false);
        expect(item.hasAttribute('aria-labelledby')).toBe(false);
    });

    it('requires a label but for the decorative form, and takes no state word', () => {
        // @ts-expect-error a colour tone needs a label
        void (<StatusDot tone={BAY} />);
        // @ts-expect-error a bare colour dot needs a label
        void (<StatusDot tone={BAY} bare />);
        // @ts-expect-error a colour tone says no state word
        void (<StatusDot tone={BAY} label="Bay 1" state="down" />);
        void (<StatusDot tone={BAY} decorative />);
        void (<StatusDot tone={BAY} label="Bay 1" bare />);
        const either: StatusDotTone | ColourTone = BAY as StatusDotTone | ColourTone;
        void (<StatusDot tone={either} label="Bay 1" />);
        // @ts-expect-error a tone that may be a colour needs a label
        void (<StatusDot tone={either} bare />);
    });

    it('draws a refused colour as the hollow ring, keeps the words, and says it once', () => {
        const tone = { colour: 'rgb(0 0 0 / 50%)' };
        const root = render(<StatusDot label="Bay 1" tone={tone} />).container;
        render(<StatusDot label="Bay 2" tone={tone} />);
        const item = part(root, 'status-dot');
        expect(item.dataset.tone).toBe('neutral');
        const dot = part(root, 'status-dot-dot');
        for (const cls of STATUS_DOT_HOLLOW.split(' ')) expect(dot.classList).toContain(cls);
        expect(dot.hasAttribute('style')).toBe(false);
        expect(root.querySelector('[data-slot="status-dot-state"]')).toBeNull();
        expect(item.textContent).toBe('Bay 1');
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toBe(
            '[brix] StatusDot: the tone colour "rgb(0 0 0 / 50%)" was not used: it is ' +
                'translucent, and a tone is derived from an opaque colour. The dot is drawn as the ' +
                "unknown state's hollow ring.",
        );
    });
});
