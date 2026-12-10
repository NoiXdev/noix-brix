import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExpandCaret } from './ExpandCaret';

afterEach(cleanup);

const glyph = (container: HTMLElement) =>
    container.querySelector('[data-testid="expand-caret-glyph"]') as HTMLElement;

describe('ExpandCaret', () => {
    // Fails if: aria-expanded stops following `expanded`, or the chevron stops turning down.
    it('is a button that says whether it is open and turns its chevron down', () => {
        const open = render(<ExpandCaret expanded />);
        const button = open.container.querySelector('button') as HTMLElement;
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(glyph(open.container).classList.contains('rotate-90')).toBe(true);

        const closed = render(<ExpandCaret expanded={false} />);
        expect(closed.container.querySelector('button')!.getAttribute('aria-expanded')).toBe(
            'false',
        );
        expect(glyph(closed.container).classList.contains('rotate-90')).toBe(false);
    });

    // Fails if: the default chevron is lost, or a node given as `icon` does not replace it, or a
    // custom glyph stops turning with the state.
    it('draws its own chevron, and an icon node replaces it', () => {
        const own = render(<ExpandCaret expanded={false} />);
        expect(own.container.querySelectorAll('svg')).toHaveLength(1);

        const custom = render(
            <ExpandCaret expanded={false} icon={<i data-testid="custom-glyph" />} />,
        );
        expect(custom.container.querySelector('[data-testid="custom-glyph"]')).not.toBeNull();
        expect(custom.container.querySelector('svg')).toBeNull();
        expect(glyph(custom.container).classList.contains('rotate-90')).toBe(false);
        // A glyph of the caller's turns with the state, the way the default one does.
        custom.rerender(<ExpandCaret expanded icon={<i data-testid="custom-glyph" />} />);
        expect(glyph(custom.container).classList.contains('rotate-90')).toBe(true);
    });

    // Fails if: the label, test id or click of the caller stop reaching the button.
    it('passes the label, test id and click of the caller to the button', () => {
        const onClick = vi.fn();
        const { container } = render(
            <ExpandCaret
                expanded={false}
                aria-label="Expand"
                data-testid="caret"
                onClick={onClick}
            />,
        );
        const button = container.querySelector('[data-testid="caret"]') as HTMLElement;
        expect(button.getAttribute('aria-label')).toBe('Expand');
        fireEvent.click(button);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    // Fails if: className replaces the recipe instead of joining it.
    it('keeps its own classes beside a consumer className', () => {
        const { container } = render(<ExpandCaret expanded className="extra-class" />);
        const classes = container.querySelector('button')!.className.split(/\s+/);
        expect(classes).toContain('extra-class');
        expect(classes).toContain('size-5');
        expect(classes).toContain('focus-visible:ring-offset-2');
    });

    // Fails if: `{...rest}` moves after the caret's own state, so a consumer can retype it or lie
    // about whether it is open.
    it('keeps its type and aria-expanded against a consumer value, even undefined', () => {
        const hostile = { type: 'submit', 'aria-expanded': undefined };
        const { container } = render(<ExpandCaret expanded {...(hostile as object)} />);
        const button = container.querySelector('button')!;
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-expanded')).toBe('true');
    });

    // Fails if: an empty icon node (null, whitespace) draws nothing instead of the default.
    it('falls back to the chevron for an icon that holds nothing', () => {
        const { container } = render(<ExpandCaret expanded={false} icon={null} />);
        expect(container.querySelectorAll('svg')).toHaveLength(1);
    });

    // Fails if: a caret that is not focusable stays in the tab order, leaves the accessibility
    // tree (a touch or switch user then has nothing to press) or speaks the row's state.
    it('is out of the tab order but still a control when it is not focusable, and turns', () => {
        const { container } = render(
            <ExpandCaret expanded focusable={false} aria-label="Collapse Brakes" />,
        );
        const button = container.querySelector('button')!;
        expect(button.getAttribute('tabindex')).toBe('-1');
        expect(button.hasAttribute('aria-hidden')).toBe(false);
        expect(button.getAttribute('aria-label')).toBe('Collapse Brakes');
        expect(button.hasAttribute('aria-expanded')).toBe(false);
        expect(container.querySelector('[data-testid="expand-caret-glyph"]')!.className).toContain(
            'rotate-90',
        );
    });
});
