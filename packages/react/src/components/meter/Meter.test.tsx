import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { UiLanguageProvider } from '../../language';
import { stateToneDotClasses, type StateTone } from '../badge';
import { Meter, type MeterProps } from './Meter';
import { METER_BAR_FILL, METER_BAR_SHARE_ALONE } from './meterBarClasses';

afterEach(cleanup);

const NBSP = '\u00a0';

const draw = (props: Partial<MeterProps> = {}): HTMLElement =>
    render(<Meter value={14} max={40} label="Inner tubes on the shelf" locale="en" {...props} />)
        .container;

const slot = (root: ParentNode, name: string): HTMLElement | null =>
    root.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const track = (root: ParentNode): HTMLElement => slot(root, 'meter-track')!;
const fill = (root: ParentNode): HTMLElement | null => slot(root, 'meter-fill');
const classes = (el: Element | null): string[] => [...(el?.classList ?? [])];
const valueText = (root: ParentNode) => track(root).getAttribute('aria-valuetext');
/** The readout's own text, before the share's span. */
const ownText = (element: Element) =>
    [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join('')
        .trim();

describe('Meter', () => {
    it('draws the label, the readout and a track named by the label', () => {
        const root = draw();
        expect(slot(root, 'meter-head')).not.toBeNull();
        const label = slot(root, 'meter-label')!;
        expect(label.textContent).toBe('Inner tubes on the shelf');
        const readout = slot(root, 'meter-readout')!;
        expect(readout.getAttribute('aria-hidden')).toBe('true');
        expect(ownText(readout)).toBe('14');
        expect(readout.querySelector('span')?.textContent).toBe('35%');
        const bar = track(root);
        expect(bar.getAttribute('role')).toBe('meter');
        expect(label.id).toBeTruthy();
        expect(bar.getAttribute('aria-labelledby')).toBe(label.id);
        expect(bar.getAttribute('aria-valuemin')).toBe('0');
        expect(bar.getAttribute('aria-valuemax')).toBe('40');
        expect(bar.getAttribute('aria-valuenow')).toBe('14');
        expect(bar.getAttribute('aria-valuetext')).toBe('14, 35%');
    });

    it('draws the fill from the inline start at its share', () => {
        const root = draw();
        expect(fill(root)!.style.width).toBe('35%');
        for (const token of METER_BAR_FILL.split(' ')) expect(classes(fill(root))).toContain(token);
        expect(classes(fill(root))).toContain('bg-primary');
        expect(root.querySelector('[tabindex]')).toBeNull();
        expect(root.querySelector('button, a, input')).toBeNull();
    });

    it('draws no fill at 0 and writes 0 and 0%', () => {
        const root = draw({ value: 0, max: 12 });
        expect(fill(root)).toBeNull();
        expect(valueText(root)).toBe('0, 0%');
    });

    it('never draws a fill under 4px and writes a tiny share to a tenth', () => {
        const root = draw({ value: 1, max: 400 });
        expect(fill(root)!.style.width).toBe('0.3%');
        expect(classes(fill(root))).toContain('min-w-1');
        expect(valueText(root)).toBe('1, 0.3%');
    });

    it('fills the whole track at the maximum', () => {
        const root = draw({ value: 20, max: 20, tone: 'success' });
        expect(fill(root)!.style.width).toBe('100%');
        expect(classes(fill(root))).toContain('bg-success');
        expect(valueText(root)).toBe('20, 100%');
    });

    it('above the maximum fills the track, clamps aria-valuenow and writes the true value', () => {
        const root = draw({ value: 44, max: 40, unit: 'h', tone: 'danger' });
        expect(fill(root)!.style.width).toBe('100%');
        expect(track(root).getAttribute('aria-valuenow')).toBe('40');
        expect(valueText(root)).toBe(`44${NBSP}h, 110%`);
        const readout = slot(root, 'meter-readout')!;
        expect(ownText(readout)).toBe(`44${NBSP}h`);
        expect(readout.querySelector('span')?.textContent).toBe('110%');
        expect(classes(fill(root))).toContain('bg-destructive');
    });

    it('reads a negative or non-finite value as 0', () => {
        for (const value of [-3, NaN]) {
            const root = draw({ value });
            expect(track(root).getAttribute('aria-valuenow')).toBe('0');
            expect(valueText(root)).toBe('0, 0%');
            expect(fill(root)).toBeNull();
            cleanup();
        }
    });

    it('with a maximum of 0 or below writes the value only, on a range of 0 to 1', () => {
        const root = draw({ value: 5, max: 0 });
        expect(track(root).getAttribute('aria-valuemax')).toBe('1');
        expect(track(root).getAttribute('aria-valuenow')).toBe('0');
        expect(valueText(root)).toBe('5');
        const readout = slot(root, 'meter-readout')!;
        expect(readout.textContent).toBe('5');
        expect(readout.querySelector('span')).toBeNull();
        expect(fill(root)).toBeNull();
    });

    it('readout value, share and none hide from sight only', () => {
        const value = draw({ readout: 'value' });
        expect(slot(value, 'meter-readout')!.textContent).toBe('14');
        const share = draw({ readout: 'share' });
        const shown = slot(share, 'meter-readout')!;
        expect(shown.textContent).toBe('35%');
        expect(classes(shown.querySelector('span'))).toEqual(METER_BAR_SHARE_ALONE.split(' '));
        const none = draw({ readout: 'none' });
        expect(slot(none, 'meter-readout')).toBeNull();
        expect(slot(none, 'meter-head')).not.toBeNull();
        expect(slot(none, 'meter-label')).not.toBeNull();
        for (const root of [value, share, none]) expect(valueText(root)).toBe('14, 35%');
    });

    it('format and unit write the value', () => {
        const formatted = draw({ format: (value: number) => `${value} of 40` });
        expect(ownText(slot(formatted, 'meter-readout')!)).toBe('14 of 40');
        expect(valueText(formatted)).toBe('14 of 40, 35%');
        const unit = draw({ value: 3.2, max: 5, unit: 'GB' });
        expect(valueText(unit)).toBe(`3.2${NBSP}GB, 64%`);
    });

    it("takes the tone's fill", () => {
        for (const tone of Object.keys(stateToneDotClasses) as StateTone[]) {
            const drawn = classes(fill(draw({ tone })));
            expect(drawn).toContain(stateToneDotClasses[tone]);
            expect(drawn).not.toContain('bg-primary');
        }
        expect(classes(fill(draw({ tone: 'teal' as never })))).toContain('bg-primary');
    });

    it("takes a role over the tone, and ignores anything that is not a custom property's name", () => {
        const named = fill(draw({ role: '--series-2', tone: 'success' }))!;
        expect(named.getAttribute('style')).toContain('background-color: var(--series-2)');
        expect(classes(named)).not.toContain('bg-success');
        expect(classes(named)).not.toContain('bg-primary');
        for (const role of ['red', '--x;color:red']) {
            const ignored = fill(draw({ role }))!;
            expect(classes(ignored)).toContain('bg-primary');
            expect(ignored.getAttribute('style') ?? '').not.toContain('background-color');
        }
    });

    it('size sm draws the 4px track', () => {
        const drawn = classes(track(draw({ size: 'sm' })));
        expect(drawn).toContain('h-1');
        expect(drawn).not.toContain('h-2');
    });

    it("without a label names the track by the caller's aria-label or aria-labelledby", () => {
        const labelled = draw({ label: undefined, 'aria-label': 'Brake pads reserved' });
        expect(track(labelled).getAttribute('aria-label')).toBe('Brake pads reserved');
        expect(slot(labelled, 'meter')!.getAttribute('aria-label')).toBeNull();
        expect(slot(labelled, 'meter-label')).toBeNull();
        const head = slot(labelled, 'meter-head')!;
        expect(
            [...head.querySelectorAll('[data-slot]')].map((part) => part.getAttribute('data-slot')),
        ).toEqual(['meter-readout']);
        const pointed = draw({ label: undefined, 'aria-labelledby': 'x' });
        expect(track(pointed).getAttribute('aria-labelledby')).toBe('x');
        expect(slot(pointed, 'meter')!.getAttribute('aria-labelledby')).toBeNull();
    });

    it('lands class and other attributes on the root', () => {
        const root = draw({ className: 'w-60', id: 'tubes', title: 'Tubes', ...{ 'data-x': 'y' } });
        const meter = slot(root, 'meter')!;
        expect(classes(meter)).toContain('w-60');
        expect(classes(meter)).toContain('grid');
        expect(meter.id).toBe('tubes');
        expect(meter.getAttribute('title')).toBe('Tubes');
        expect(meter.getAttribute('data-x')).toBe('y');
        const bar = track(root);
        expect(bar.getAttribute('id')).toBeNull();
        expect(bar.getAttribute('title')).toBeNull();
        expect(bar.getAttribute('data-x')).toBeNull();
    });

    it('reads its value text from the label overrides', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ meterValueText: '{share} ({value})' }}>
                <Meter value={14} max={40} label="Inner tubes" locale="en" />
            </UiLabelsProvider>,
        );
        expect(valueText(container)).toBe('35% (14)');
    });

    it('the provided language writes numbers and shares when no locale is given', () => {
        const under = (language: string) =>
            render(
                <UiLanguageProvider language={language}>
                    <Meter value={1234.5} max={5000} label="Spokes" />
                </UiLanguageProvider>,
            ).container;
        const percent = new Intl.NumberFormat('de', {
            style: 'percent',
            maximumFractionDigits: 1,
        }).format(0.247);
        expect(valueText(under('de'))).toBe(
            `${new Intl.NumberFormat('de').format(1234.5)}, ${percent}`,
        );
        cleanup();
        const runtime = new Intl.NumberFormat().format(1234.5);
        expect(valueText(under('en_US'))?.startsWith(runtime)).toBe(true);
    });

    it('names the track by its label even when a caller gives aria-labelledby', () => {
        const root = draw({ 'aria-labelledby': 'elsewhere' });
        const label = slot(root, 'meter-label')!;
        expect(track(root).getAttribute('aria-labelledby')).toBe(label.getAttribute('id'));
        expect(slot(root, 'meter')!.getAttribute('aria-labelledby')).toBeNull();
    });
});
