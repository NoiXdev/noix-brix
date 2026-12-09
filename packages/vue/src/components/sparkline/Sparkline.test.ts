import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import Sparkline from './Sparkline.vue';

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.documentElement.lang = '';
});

function draw(props: Record<string, unknown>, attrs: Record<string, unknown> = {}) {
    document.documentElement.lang = 'en';
    const wrapper = mount(Sparkline, { props: { values: [1, 3, 2, 5], ...props }, attrs });
    mounted.push(wrapper);
    return wrapper.get('svg').element as SVGElement;
}

describe('Sparkline', () => {
    it('is an img named by label and the computed range', () => {
        const svg = draw({ label: 'Jobs closed per day' });
        expect(svg.getAttribute('role')).toBe('img');
        expect(svg.getAttribute('aria-label')).toBe('Jobs closed per day, 1 to 5');
        expect(svg.getAttribute('viewBox')).toBe('0 0 100 24');
        expect(svg.getAttribute('preserveAspectRatio')).toBe('none');
        expect(svg.getAttribute('data-slot')).toBe('sparkline');
        const line = svg.querySelector('[data-slot="sparkline-line"]')!;
        expect(line.tagName.toLowerCase()).toBe('polyline');
        expect(line.getAttribute('stroke-width')).toBe('1.5');
        expect(line.getAttribute('vector-effect')).toBe('non-scaling-stroke');
        expect(line.getAttribute('stroke')).toBe('currentColor');
    });

    it('formats the range in the page language with at most two decimals', () => {
        document.documentElement.lang = 'de';
        const wrapper = mount(Sparkline, { props: { values: [1.234, 2000.5] } });
        mounted.push(wrapper);
        expect(wrapper.get('svg').attributes('aria-label')).toBe('1,23 to 2.000,5');
    });

    it('says one value throughout when every value is the same', () => {
        expect(draw({ values: [4, 4, 4] }).getAttribute('aria-label')).toBe('4 throughout');
    });

    it('says no data when there are fewer than two points and keeps its box', () => {
        for (const values of [[], [7], [null, 3, null], [null, null]]) {
            const svg = draw({ values, label: 'Returns' });
            expect(svg.getAttribute('aria-label')).toBe('Returns, no data');
            expect(svg.children).toHaveLength(0);
            expect(svg.getAttribute('class')).toContain('h-7');
        }
    });

    it('a summary replaces the computed one', () => {
        const svg = draw({ label: 'Bench hours', summary: 'two days missing' });
        expect(svg.getAttribute('aria-label')).toBe('Bench hours, two days missing');
    });

    it('is named by the summary alone without a label', () => {
        expect(draw({}).getAttribute('aria-label')).toBe('1 to 5');
    });

    // Fails if: an empty summary with no label leaves a role="img" with an empty name.
    it('falls back to the computed summary when summary is empty and there is no label', () => {
        expect(draw({ summary: '' }).getAttribute('aria-label')).toBe('1 to 5');
        expect(draw({ summary: '', label: 'Bench hours' }).getAttribute('aria-label')).toBe(
            'Bench hours',
        );
    });

    // Fails if: an empty or invalid `<html lang>` stops falling back to German, the one rule the
    // package's number and time formats follow.
    it('formats in German when the page language is empty or invalid', () => {
        for (const lang of ['', 'not a tag!']) {
            document.documentElement.lang = lang;
            const wrapper = mount(Sparkline, { props: { values: [1.234, 2000.5] } });
            mounted.push(wrapper);
            expect(wrapper.get('svg').attributes('aria-label')).toBe('1,23 to 2.000,5');
        }
    });

    it('decorative hides it and gives it no name', () => {
        const svg = draw({ decorative: true, label: 'Jobs' });
        expect(svg.getAttribute('aria-hidden')).toBe('true');
        expect(svg.hasAttribute('role')).toBe(false);
        expect(svg.hasAttribute('aria-label')).toBe(false);
    });

    it('names --series-1 by default and another role by name', () => {
        expect(draw({}).getAttribute('style')).toContain('--brix-spark-ink: var(--series-1)');
        expect(draw({ color: '--warning' }).getAttribute('style')).toContain(
            '--brix-spark-ink: var(--warning)',
        );
        expect(draw({}).getAttribute('class')).toContain('text-(color:--brix-spark-ink)');
    });

    it('ignores a colour that is not a custom property name', () => {
        for (const color of ['red', 'warning', '--a, red', 'var(--x)', '--']) {
            expect(draw({ color }).getAttribute('style')).toContain(
                '--brix-spark-ink: var(--series-1)',
            );
        }
    });

    it('draws a dot for a lone value', () => {
        const svg = draw({ values: [1, 2, null, 5, null, 3, 4] });
        const dots = svg.querySelectorAll('[data-slot="sparkline-dot"]');
        expect(dots).toHaveLength(1);
        expect(dots[0]!.tagName.toLowerCase()).toBe('path');
        expect(dots[0]!.getAttribute('d')).toBe('M50,2 l0,0');
        expect(dots[0]!.getAttribute('stroke-width')).toBe('3');
        expect(dots[0]!.getAttribute('stroke-linecap')).toBe('round');
        expect(svg.querySelectorAll('[data-slot="sparkline-line"]')).toHaveLength(2);
    });

    it('a fixed domain moves the line', () => {
        const svg = draw({ values: [0, 50], domain: [0, 100] });
        expect(svg.querySelector('[data-slot="sparkline-line"]')!.getAttribute('points')).toBe(
            '0,22 100,12',
        );
    });

    it("a caller's class replaces the default size", () => {
        const svg = draw({ class: 'h-5 w-24' });
        const classes = svg.getAttribute('class')!.split(/\s+/);
        expect(classes).toContain('h-5');
        expect(classes).toContain('w-24');
        expect(classes).not.toContain('h-7');
        expect(classes).not.toContain('w-full');
    });

    it('passes other attributes to the svg', () => {
        expect(draw({}, { 'data-testid': 'spark' }).getAttribute('data-testid')).toBe('spark');
    });
});
