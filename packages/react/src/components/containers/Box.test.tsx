import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Box } from './Box';

afterEach(cleanup);

describe('Box', () => {
    it('renders its content inside one element', () => {
        const { container } = render(
            <Box>
                <p>Rear wheel</p>
            </Box>,
        );
        const root = container.firstElementChild!;
        expect(root.tagName).toBe('DIV');
        expect(root.textContent).toBe('Rear wheel');
    });

    it('carries the border, radius and padding derived from Card’s scale', () => {
        const { container } = render(<Box />);
        const classes = Array.from(container.firstElementChild!.classList);
        expect(classes).toContain('border');
        expect(classes).toContain('border-border');
        expect(classes).toContain('rounded-xl');
        expect(classes).toContain('p-4');
    });

    // Fails if: `bg-background` is dropped (the Box goes transparent) or becomes `bg-card`.
    it('paints the page surface, not the card surface', () => {
        const { container } = render(<Box />);
        const classes = Array.from(container.firstElementChild!.classList);
        expect(classes).toContain('bg-background');
        expect(classes).not.toContain('bg-card');
    });

    // Fails if: any class is added to the root, divider or otherwise.
    it('carries exactly its five classes and so no divider', () => {
        const { container } = render(<Box />);
        expect(Array.from(container.firstElementChild!.classList).sort()).toEqual(
            ['bg-background', 'border', 'border-border', 'p-4', 'rounded-xl'].sort(),
        );
    });

    it("lets a caller's class win a conflict with its own", () => {
        const { container } = render(<Box className="p-6 rounded-md" />);
        const classes = Array.from(container.firstElementChild!.classList);
        expect(classes).toContain('p-6');
        expect(classes).toContain('rounded-md');
        expect(classes).not.toContain('p-4');
        expect(classes).not.toContain('rounded-xl');
    });

    it('does not claim the form-section slot', () => {
        const { container } = render(<Box />);
        expect(container.firstElementChild!.getAttribute('data-slot')).toBe('box');
    });

    it('renders no head, no divider and nothing but its children', () => {
        const { container } = render(
            <Box>
                <span>only</span>
            </Box>,
        );
        const root = container.firstElementChild!;
        expect(root.children).toHaveLength(1);
        expect(root.children[0]?.tagName).toBe('SPAN');
        expect(root.querySelector('[data-slot$="head"], [data-slot$="header"], hr')).toBeNull();
    });

    it('lands a data attribute and a handler on the root, and keeps its own data-slot', () => {
        const onClick = vi.fn();
        const { container } = render(
            <Box data-testid="b" data-slot="evil" onClick={onClick}>
                x
            </Box>,
        );
        const root = container.firstElementChild!;
        expect(root.getAttribute('data-testid')).toBe('b');
        expect(root.getAttribute('data-slot')).toBe('box');
        fireEvent.click(root);
        expect(onClick).toHaveBeenCalledTimes(1);
    });
});
