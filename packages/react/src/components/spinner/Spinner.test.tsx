import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Spinner } from './Spinner';

afterEach(cleanup);

const glyph = (container: HTMLElement): SVGElement =>
    container.querySelector('[data-slot="spinner"]') as SVGElement;

const classesOf = (element: Element): string[] =>
    (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);

describe('Spinner', () => {
    it('draws a hidden spinner', () => {
        const { container } = render(<Spinner />);
        const svg = glyph(container);
        expect(svg.tagName.toLowerCase()).toBe('svg');
        expect(svg.getAttribute('aria-hidden')).toBe('true');
        expect(svg.hasAttribute('role')).toBe(false);
        expect(classesOf(svg)).toContain('size-4');
        // Alone it is the outermost element: no status region, no words.
        expect(container.firstElementChild).toBe(svg);
        expect(container.querySelector('[role="status"]')).toBeNull();
    });

    it('draws the small size', () => {
        const { container } = render(<Spinner size="sm" />);
        expect(classesOf(glyph(container))).toContain('size-3.5');
        expect(classesOf(glyph(container))).not.toContain('size-4');
    });

    it('turns only with motion allowed', () => {
        const { container } = render(<Spinner />);
        const svg = glyph(container);
        expect(classesOf(svg)).toContain('animate-[spin_0.8s_linear_infinite]');
        expect(classesOf(svg)).toContain('motion-reduce:animate-none');
        // The arc is drawn whatever the motion setting: a track and an arc, both circles.
        const circles = Array.from(svg.querySelectorAll('circle'));
        expect(circles).toHaveLength(2);
        expect(classesOf(circles[0]!)).toContain('opacity-25');
        expect(classesOf(circles[1]!)).toContain('[stroke-dasharray:15_100]');
        expect(circles[1]!.getAttribute('stroke-linecap')).toBe('round');
        for (const circle of circles) {
            expect(circle.getAttribute('r')).toBe('6');
            expect(circle.getAttribute('stroke-width')).toBe('2.5');
        }
    });

    it('says its words in a status region', () => {
        const { container } = render(<Spinner>Saving…</Spinner>);
        const status = screen.getByRole('status');
        expect(status.getAttribute('data-slot')).toBe('spinner-status');
        expect(status.textContent).toBe('Saving…');
        expect(status.querySelector('[data-slot="spinner"]')!.getAttribute('aria-hidden')).toBe(
            'true',
        );
        expect(classesOf(status)).toEqual(
            expect.arrayContaining([
                'inline-flex',
                'gap-1.5',
                'text-[12.5px]',
                'text-muted-foreground',
            ]),
        );
        expect(container.firstElementChild).toBe(status);
    });

    it('takes the surrounding ink', () => {
        const { container } = render(<Spinner />);
        const svg = glyph(container);
        expect(svg.getAttribute('fill')).toBe('none');
        for (const circle of Array.from(svg.querySelectorAll('circle'))) {
            expect(circle.getAttribute('stroke')).toBe('currentColor');
        }
    });

    it('puts a class and attributes on the outermost element', () => {
        const { container, unmount } = render(
            <Spinner className="text-primary" data-icon="inline-start" />,
        );
        expect(classesOf(glyph(container))).toContain('text-primary');
        expect(glyph(container).getAttribute('data-icon')).toBe('inline-start');
        unmount();
        const worded = render(<Spinner className="mt-2">Loading more jobs…</Spinner>);
        expect(classesOf(screen.getByRole('status'))).toContain('mt-2');
        expect(classesOf(glyph(worded.container))).not.toContain('mt-2');
    });

    it('draws an empty region before its words arrive, and the same region with them', () => {
        const { container, rerender } = render(<Spinner>{false}</Spinner>);
        // No words yet: the region is on the page, with nothing in it to draw or to say.
        const region = screen.getByRole('status');
        expect(region.getAttribute('data-slot')).toBe('spinner-status');
        expect(glyph(container)).toBeNull();
        expect(region.textContent).toBe('');
        rerender(<Spinner>{'Saving…'}</Spinner>);
        // The words arrive inside the region that was already there, with the arc beside them.
        expect(screen.getByRole('status')).toBe(region);
        expect(glyph(container)).not.toBeNull();
        expect(region.textContent).toBe('Saving…');
        for (const empty of [null, undefined, '']) {
            rerender(<Spinner>{empty}</Spinner>);
            expect(screen.getByRole('status'), String(empty)).toBe(region);
            expect(glyph(container), String(empty)).toBeNull();
        }
    });
});
