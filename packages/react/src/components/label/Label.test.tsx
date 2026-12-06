import { cleanup, createEvent, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Label } from './Label';

afterEach(cleanup);

const label = (container: HTMLElement): HTMLElement => container.firstElementChild as HTMLElement;

describe('Label', () => {
    it('renders a label element with its text and for-attribute', () => {
        const { container } = render(<Label htmlFor="tag-number">Tag number</Label>);
        expect(label(container).tagName).toBe('LABEL');
        expect(label(container).textContent).toBe('Tag number');
        expect(label(container).getAttribute('for')).toBe('tag-number');
    });

    it('marks itself so the page-density rules can find it', () => {
        const { container } = render(<Label />);
        expect(label(container).getAttribute('data-slot')).toBe('label');
    });

    it('lets a caller class win over the default size', () => {
        const { container } = render(<Label className="text-xs" />);
        const classes = Array.from(label(container).classList);
        expect(classes).toContain('text-xs');
        expect(classes).not.toContain('text-sm');
    });

    it('hands the element to a ref and passes other props through', () => {
        let node: HTMLElement | null = null;
        const { container } = render(
            <Label
                ref={(el) => {
                    node = el;
                }}
                id="heading"
            />,
        );
        expect(node).toBe(label(container));
        expect(label(container).id).toBe('heading');
    });

    it('draws another element when `as` names one', () => {
        const { container } = render(<Label as="span">Address</Label>);
        expect(label(container).tagName).toBe('SPAN');
        expect(label(container).getAttribute('data-slot')).toBe('label');
    });

    describe('double click', () => {
        it('prevents the text selection a double click would start', () => {
            const { container } = render(<Label>Tag number</Label>);
            const event = createEvent.mouseDown(label(container), { detail: 2 });
            fireEvent(label(container), event);
            expect(event.defaultPrevented).toBe(true);
        });

        it('leaves a single click alone', () => {
            const { container } = render(<Label>Tag number</Label>);
            const event = createEvent.mouseDown(label(container), { detail: 1 });
            fireEvent(label(container), event);
            expect(event.defaultPrevented).toBe(false);
        });

        it('runs the consumer handler first, and respects its preventDefault', () => {
            const seen: number[] = [];
            const { container } = render(
                <Label onMouseDown={() => seen.push(1)}>Tag number</Label>,
            );
            const event = createEvent.mouseDown(label(container), { detail: 3 });
            fireEvent(label(container), event);
            expect(seen).toEqual([1]);
            expect(event.defaultPrevented).toBe(true);
        });

        it('does not prevent twice when the consumer already did', () => {
            const spy = vi.fn();
            const { container } = render(
                <Label
                    onMouseDown={(event) => {
                        event.preventDefault();
                        spy(event.defaultPrevented);
                    }}
                >
                    Tag number
                </Label>,
            );
            const event = createEvent.mouseDown(label(container), { detail: 2 });
            fireEvent(label(container), event);
            expect(spy).toHaveBeenCalledWith(true);
            expect(event.defaultPrevented).toBe(true);
        });
    });
});
