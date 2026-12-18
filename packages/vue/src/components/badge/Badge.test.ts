import { toneFromColour, toneGrounds, type DerivedTone } from '@noix-dev/brix-tokens/tone';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { resetToneColourForTests } from '../../lib/toneColour';
import Badge from './Badge.vue';
import {
    colourToneClasses,
    resolveBadgeTone,
    stateToneClasses,
    stateToneDotClasses,
    stateToneEdgeClasses,
    toneClasses,
    type BadgeTone,
    type DerivedToneShape,
    type Tone,
} from './index';

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    resetToneColourForTests();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
    warn.mockRestore();
    vi.unstubAllEnvs();
});

describe('Badge', () => {
    it('renders its label', () => {
        const wrapper = mount(Badge, { slots: { default: 'Open' } });
        expect(wrapper.text()).toContain('Open');
    });

    it('applies the tone class', () => {
        const wrapper = mount(Badge, { props: { tone: 'orange' }, slots: { default: 'Urgent' } });
        expect(wrapper.attributes('data-tone')).toBe('orange');
    });

    // A chip that carries its own size takes `toneClasses` straight, without the badge's
    // shape. If the two ever stop agreeing, a chip and a badge of the same tone would be
    // different colours — so they are built from one map, and this proves it.
    it('renders each tone from the shared toneClasses map', () => {
        for (const [tone, classes] of Object.entries(toneClasses)) {
            const wrapper = mount(Badge, {
                props: { hue: tone as Tone },
                slots: { default: 'x' },
            });
            for (const cls of classes.split(' ')) {
                expect(wrapper.classes()).toContain(cls);
            }
        }
    });

    // The test above reads the same map the component does, so it cannot see a wrong
    // colour — only a `badgeVariants` that stopped being built from the map. The two
    // tones that follow the theme rather than a fixed palette are therefore pinned by
    // name here: these are the utilities the token wiring emits, and a tone spelled any
    // other way would render unthemed in some palette while every other test stayed
    // green.
    //
    // `teal` names the primary pair on purpose. The wash and its text are the one pair
    // `contract.json` gates, so this tone cannot fall below AA in any theme without
    // `pnpm theme:check` failing; on the raw brand rung it measured 2.93 in one of the
    // three shipped themes. `dark:text-primary-on-wash` repeats the base class because
    // the role is already mode-aware — it is kept so every tone in the map has the same
    // shape, not because anything changes.
    it('draws its teal tone from the gated primary pair and its orange tone from the ramp', () => {
        expect(toneClasses.teal).toBe(
            'bg-primary/10 text-primary-on-wash dark:bg-primary/15 dark:text-primary-on-wash',
        );
        expect(toneClasses.orange).toBe(
            'bg-brand-alt/10 text-brand-alt-dark dark:bg-brand-alt/15 dark:text-brand-alt-light',
        );
    });

    it('defaults to the neutral tone', () => {
        const wrapper = mount(Badge, { slots: { default: 'x' } });
        expect(wrapper.attributes('data-tone')).toBe('neutral');
    });
});

describe('Badge semantic tones', () => {
    const wrap = (props: Record<string, unknown> = {}) =>
        mount(Badge, { props, slots: { default: 'Ready' } });

    it('draws each state tone from the shared map, in one share for both modes', () => {
        for (const [tone, classes] of Object.entries(stateToneClasses)) {
            const wrapper = wrap({ tone });
            expect(wrapper.attributes('data-tone')).toBe(tone);
            for (const cls of classes.split(' ')) expect(wrapper.classes()).toContain(cls);
            // One share for light and dark: a `dark:` override would be a pairing the gate does not measure.
            expect(wrapper.classes().some((c) => c.startsWith('dark:'))).toBe(false);
        }
    });

    it('pins the state tones to the gated role pairs', () => {
        expect(stateToneClasses).toEqual({
            neutral: 'bg-muted text-foreground',
            info: 'bg-info/10 text-info-on-wash',
            success: 'bg-success/10 text-success-on-wash',
            warning: 'bg-warning/10 text-warning-on-wash',
            danger: 'bg-destructive/10 text-destructive-on-wash',
        });
    });

    it('keeps the badge shape on a state tone', () => {
        expect(wrap({ tone: 'info' }).classes()).toEqual(
            expect.arrayContaining(['inline-flex', 'rounded-full', 'text-[10.5px]']),
        );
    });

    it('draws a decorative dot in the tone role, only with a tone', () => {
        const dotted = wrap({ tone: 'warning', dot: true });
        const dot = dotted.find('[data-slot="badge-dot"]');
        expect(dot.exists()).toBe(true);
        expect(dot.attributes('aria-hidden')).toBe('true');
        expect(dot.classes()).toEqual(
            expect.arrayContaining(['size-1.5', 'rounded-full', 'bg-warning']),
        );
        expect(wrap({ tone: 'warning' }).find('[data-slot="badge-dot"]').exists()).toBe(false);
        expect(wrap({ dot: true }).find('[data-slot="badge-dot"]').exists()).toBe(false);
        expect(wrap({ hue: 'teal', dot: true }).find('[data-slot="badge-dot"]').exists()).toBe(
            false,
        );
    });

    it('draws a consumer pair through inline custom properties and fixed classes', () => {
        const wrapper = wrap({
            tone: { wash: '--maintenance', ink: '--maintenance-on-wash' },
            dot: true,
        });
        const style = wrapper.attributes('style') ?? '';
        expect(style).toContain('--brix-tone-wash: var(--maintenance)');
        expect(style).toContain('--brix-tone-ink: var(--maintenance-on-wash)');
        expect(wrapper.attributes('data-tone')).toBe('custom');
        expect(wrapper.classes()).toEqual(
            expect.arrayContaining([
                'bg-(color:--brix-tone-wash)/10',
                'text-(color:--brix-tone-ink)',
            ]),
        );
        expect(wrapper.find('[data-slot="badge-dot"]').classes()).toContain(
            'bg-(color:--brix-tone-wash)',
        );
    });

    it('draws a badge with no tone exactly as before', () => {
        const wrapper = wrap();
        expect(wrapper.html()).toBe(
            '<span data-slot="badge" data-tone="neutral" class="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-muted text-muted-foreground">Ready</span>',
        );
        expect(wrap({ hue: 'teal' }).classes()).toContain('text-primary-on-wash');
    });

    it('lets tone win over hue', () => {
        const wrapper = wrap({ tone: 'danger', hue: 'teal' });
        expect(wrapper.attributes('data-tone')).toBe('danger');
        expect(wrapper.classes()).toContain('text-destructive-on-wash');
        expect(wrapper.classes()).not.toContain('text-primary-on-wash');
    });

    it('still takes a hue name in tone, as before hue existed', () => {
        const wrapper = wrap({ tone: 'orange' });
        expect(wrapper.attributes('data-tone')).toBe('orange');
        expect(wrapper.classes()).toContain('text-brand-alt-dark');
    });

    it('rejects an unknown tone at the type level', () => {
        // @ts-expect-error not a tone
        const bad: BadgeTone = 'urgent';
        expect(bad).toBe('urgent');
    });

    it('pins each state tone to its dot role', () => {
        expect(stateToneDotClasses).toEqual({
            neutral: 'bg-muted-foreground',
            info: 'bg-info',
            success: 'bg-success',
            warning: 'bg-warning',
            danger: 'bg-destructive',
        });
        for (const [tone, cls] of Object.entries(stateToneDotClasses)) {
            expect(wrap({ tone, dot: true }).find('[data-slot="badge-dot"]').classes()).toContain(
                cls,
            );
        }
    });

    it('draws no dot for a hue name given to tone', () => {
        expect(wrap({ tone: 'teal', dot: true }).find('[data-slot="badge-dot"]').exists()).toBe(
            false,
        );
    });

    it('merges a consumer style with the custom tone style', () => {
        const wrapper = mount(Badge, {
            props: { tone: { wash: '--maintenance', ink: '--maintenance-on-wash' } },
            attrs: { style: 'margin-top: 4px' },
        });
        const style = wrapper.attributes('style') ?? '';
        expect(style).toContain('--brix-tone-wash');
        expect(style).toContain('margin-top: 4px');
    });

    it.each([
        ['a name without the prefix', { wash: 'maintenance', ink: '--maintenance-on-wash' }],
        ['a value that is not a name', { wash: '--a, red', ink: '--maintenance-on-wash' }],
        ['a missing wash', { wash: undefined, ink: '--maintenance-on-wash' }],
    ])('ignores a custom tone with %s and draws the hue, with no dot', (_name, tone) => {
        const bad = tone as unknown as { wash: string; ink: string };
        const plain = wrap({});
        const wrapper = wrap({ tone: bad, dot: true });
        expect(wrapper.attributes('data-tone')).toBe('neutral');
        expect(wrapper.attributes('class')).toBe(plain.attributes('class'));
        expect(wrapper.attributes('style')).toBeUndefined();
        expect(wrapper.find('[data-slot="badge-dot"]').exists()).toBe(false);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toBe(
            `[brix] Badge: the tone { wash: ${JSON.stringify(bad.wash) ?? 'undefined'}, ink: ` +
                `${JSON.stringify(bad.ink)} } was not used: a consumer pair names two custom ` +
                'properties starting with "--". The badge is drawn with no tone.',
        );
    });

    it.each([
        ['null', null],
        ['undefined', undefined],
    ])('treats a tone of %s as no tone, and draws the hue', (_name, tone) => {
        const plain = wrap({ hue: 'teal' });
        const wrapper = wrap({ tone, hue: 'teal', dot: true });
        expect(wrapper.html()).toBe(plain.html());
        expect(resolveBadgeTone(tone)).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });

    it.each(['bogus', 'toString', 'constructor', '__proto__'])(
        'ignores an unknown tone %s and draws the hue, with no dot',
        (tone) => {
            const plain = wrap({ hue: 'teal' });
            const wrapper = wrap({ tone, hue: 'teal', dot: true });
            expect(wrapper.html()).toBe(plain.html());
            expect(resolveBadgeTone(tone as BadgeTone)).toBeNull();
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]![0])).toBe(
                `[brix] Badge: the tone ${JSON.stringify(tone)} was not used: it names no tone. ` +
                    'The badge is drawn with no tone.',
            );
        },
    );

    it('pins the edge of each state tone, which the badge itself does not draw', () => {
        expect(stateToneEdgeClasses).toEqual({
            neutral: 'border-border',
            info: 'border-info/40',
            success: 'border-success/40',
            warning: 'border-warning/40',
            danger: 'border-destructive/40',
        });
        expect(Object.keys(stateToneEdgeClasses)).toEqual(Object.keys(stateToneClasses));
        for (const tone of Object.keys(stateToneClasses)) {
            expect(wrap({ tone }).classes()).not.toContain(
                stateToneEdgeClasses[tone as keyof typeof stateToneEdgeClasses],
            );
        }
    });
});

describe('Badge colour tones', () => {
    const wrap = (props: Record<string, unknown> = {}) =>
        mount(Badge, { props, slots: { default: 'Rental' } });
    const derived = (colour: string): DerivedTone =>
        toneFromColour(colour, { grounds: toneGrounds() });
    const fiveOf = (tone: DerivedToneShape): Record<string, string> => ({
        '--brix-tone-wash': tone.wash,
        '--brix-tone-ink': tone.light.ink,
        '--brix-tone-ink-dark': tone.dark.ink,
        '--brix-tone-mark': tone.light.mark,
        '--brix-tone-mark-dark': tone.dark.mark,
    });
    const styleHolds = (style: string, values: Record<string, string>): void => {
        for (const [name, value] of Object.entries(values)) {
            expect(style).toContain(`${name}: ${value}`);
        }
    };

    it('takes a derived tone from the tokens package at the type level', () => {
        expectTypeOf<DerivedTone>().toMatchTypeOf<DerivedToneShape>();
        expectTypeOf<{ colour: string }>().toMatchTypeOf<BadgeTone>();
        expectTypeOf<DerivedTone>().toMatchTypeOf<BadgeTone>();
    });

    // `parity:check` does not read this map (a property read is not a class position), so the two
    // packages' suites pin the same strings instead.
    it('pins the colour tone classes', () => {
        expect(colourToneClasses).toEqual({
            tone: 'bg-(color:--brix-tone-wash)/10 text-(color:--brix-tone-ink) dark:text-(color:--brix-tone-ink-dark)',
            dot: 'bg-(color:--brix-tone-mark) dark:bg-(color:--brix-tone-mark-dark)',
        });
    });

    it('draws a colour tone from its derived ink and mark', () => {
        const wrapper = wrap({ tone: { colour: '#fde68a' }, dot: true });
        expect(wrapper.attributes('data-tone')).toBe('colour');
        for (const cls of colourToneClasses.tone.split(' '))
            expect(wrapper.classes()).toContain(cls);
        const dot = wrapper.find('[data-slot="badge-dot"]');
        for (const cls of colourToneClasses.dot.split(' ')) expect(dot.classes()).toContain(cls);
        styleHolds(wrapper.attributes('style') ?? '', fiveOf(derived('#fde68a')));
        expect(warn).not.toHaveBeenCalled();
    });

    it('draws a derived tone as given', () => {
        const tone = derived('#f97316');
        const wrapper = wrap({ tone, dot: true });
        expect(wrapper.attributes('data-tone')).toBe('colour');
        styleHolds(wrapper.attributes('style') ?? '', fiveOf(tone));
        expect(warn).not.toHaveBeenCalled();
    });

    it('refuses a derived tone whose value is not #rrggbb, and warns once', () => {
        const tone = derived('#f97316');
        const hostile = { ...tone, light: { ...tone.light, ink: 'red;x:y' } };
        const plain = wrap({});
        const wrapper = wrap({ tone: hostile, dot: true });
        expect(wrapper.attributes('data-tone')).toBe('neutral');
        expect(wrapper.attributes('style')).toBeUndefined();
        expect(wrapper.html()).toBe(plain.html());
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toMatch(
            /^\[brix\] Badge: the tone derived from "#f97316"/,
        );
    });

    it('warns once for a refused colour, and draws the hue', () => {
        const plain = wrap({});
        const first = wrap({ tone: { colour: 'hsl(48 96% 77%)' }, dot: true });
        wrap({ tone: { colour: 'hsl(48 96% 77%)' }, dot: true });
        expect(first.html()).toBe(plain.html());
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledWith(
            '[brix] Badge: the tone colour "hsl(48 96% 77%)" was not used: the colour maths reads ' +
                'hex, rgb(), oklch() and oklab(). The badge is drawn with no tone.',
        );
    });

    it('warns once for a translucent colour', () => {
        wrap({ tone: { colour: '#fde68a80' } });
        wrap({ tone: { colour: '#fde68a80' } });
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledWith(
            '[brix] Badge: the tone colour "#fde68a80" was not used: it is translucent, and a tone ' +
                'is derived from an opaque colour. The badge is drawn with no tone.',
        );
    });

    it('warns once that an oklch() colour outside sRGB is mapped, and draws it', () => {
        const first = wrap({ tone: { colour: 'oklch(0.72 0.3 145)' }, dot: true });
        wrap({ tone: { colour: 'oklch(0.72 0.3 145)' }, dot: true });
        expect(first.attributes('data-tone')).toBe('colour');
        expect(warn).toHaveBeenCalledTimes(1);
        const message = String(warn.mock.calls[0]![0]);
        expect(message).toMatch(
            /^\[brix\] The tone colour "oklch\(0\.72 0\.3 145\)" is outside sRGB; it is drawn as #/,
        );
        expect(message).toBe(
            '[brix] The tone colour "oklch(0.72 0.3 145)" is outside sRGB; it is drawn as #00c737 ' +
                '(chroma 0.300 reduced to 0.227, lightness and hue kept).',
        );
    });

    it('prints nothing in production', () => {
        vi.stubEnv('NODE_ENV', 'production');
        wrap({ tone: { colour: 'hsl(48 96% 77%)' } });
        wrap({ tone: { colour: '#fde68a80' } });
        wrap({ tone: { colour: 'oklch(0.72 0.3 145)' } });
        wrap({ tone: { wash: 'maintenance', ink: '--x' } });
        wrap({ tone: 'bogus' as BadgeTone });
        const tone = derived('#f97316');
        wrap({ tone: { ...tone, wash: 'red' } });
        expect(warn).not.toHaveBeenCalled();
    });

    it('merges a consumer style with the colour tone style', () => {
        const wrapper = mount(Badge, {
            props: { tone: { colour: '#f97316' } },
            attrs: { style: 'margin-top: 4px' },
        });
        const style = wrapper.attributes('style') ?? '';
        expect(style).toContain('--brix-tone-wash: #f97316');
        expect(style).toContain('margin-top: 4px');
    });
});
