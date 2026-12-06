import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RecordAvatar } from './RecordAvatar';

afterEach(cleanup);

const root = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-testid="record-avatar"]') as HTMLElement;

describe('RecordAvatar', () => {
    it('marks its root so the page-density styles can find it', () => {
        const { container } = render(<RecordAvatar initials="NH" />);
        expect(root(container).getAttribute('data-slot')).toBe('record-avatar');
    });

    it('shows the initials when the record has no picture', () => {
        const { container } = render(<RecordAvatar initials="NH" />);

        expect(root(container).textContent).toBe('NH');
        expect(container.querySelector('img')).toBeNull();
    });

    it('shows the picture instead of the initials when the record has one', () => {
        const { container } = render(
            <RecordAvatar src="https://cdn.test/noelia.jpg" initials="NH" />,
        );

        expect(container.querySelector('img')!.getAttribute('src')).toBe(
            'https://cdn.test/noelia.jpg',
        );
        expect(root(container).textContent).toBe('');
    });

    it('labels the picture with the given alt text', () => {
        const { container } = render(
            <RecordAvatar
                src="https://cdn.test/noelia.jpg"
                initials="NH"
                alt="Photo of Noelia Hermann"
            />,
        );

        expect(container.querySelector('img')!.getAttribute('alt')).toBe('Photo of Noelia Hermann');
    });

    it('leaves the picture unnamed when no alt is given, as the name sits beside it', () => {
        const { container } = render(
            <RecordAvatar src="https://cdn.test/noelia.jpg" initials="NH" />,
        );

        expect(container.querySelector('img')!.getAttribute('alt')).toBe('');
    });

    // A record whose picture field is present but empty is a record without a picture.
    // Rendering `<img src="">` would re-request the page itself in some browsers.
    it.each([null, undefined, ''])('falls back to the initials for src %p', (src) => {
        const { container } = render(<RecordAvatar src={src} initials="NH" />);

        expect(container.querySelector('img')).toBeNull();
        expect(root(container).textContent).toBe('NH');
    });

    // The gradient is what makes the square read as this design system's rather than as a
    // broken image, so it stays behind a picture that fails to load.
    it('keeps the gradient behind the picture', () => {
        const { container } = render(
            <RecordAvatar src="https://cdn.test/noelia.jpg" initials="NH" />,
        );

        expect(root(container).getAttribute('style')).toContain('linear-gradient');
    });

    it('lets the caller override the default size', () => {
        const { container } = render(<RecordAvatar initials="NH" className="h-8 w-8" />);

        const classes = Array.from(root(container).classList);
        expect(classes).toContain('h-8');
        expect(classes).not.toContain('h-11');
    });

    describe('shape', () => {
        it('is a rounded square unless asked otherwise', () => {
            const { container } = render(<RecordAvatar initials="NH" />);
            const classes = Array.from(root(container).classList);

            expect(classes).toContain('rounded-xl');
            expect(classes).not.toContain('rounded-full');
        });

        it('is a circle when the shape is round, and only then', () => {
            const { container } = render(<RecordAvatar initials="NH" shape="round" />);
            const classes = Array.from(root(container).classList);

            expect(classes).toContain('rounded-full');
            expect(classes).not.toContain('rounded-xl');
        });

        it('keeps the shape on the frame, so a picture is clipped to it', () => {
            const { container } = render(
                <RecordAvatar initials="NH" shape="round" src="https://cdn.test/noelia.jpg" />,
            );

            expect(root(container).classList).toContain('overflow-hidden');
            expect(root(container).classList).toContain('rounded-full');
        });
    });

    describe('colour', () => {
        it('is made of the theme roles: the gradient from the primary, the ink on it', () => {
            const { container } = render(<RecordAvatar initials="NH" />);

            const style = root(container).getAttribute('style') ?? '';
            expect(style).toContain('var(--primary)');
            expect(style).toContain('var(--brand-alt)');
            // The 65% is what keeps the initials at 4.5:1 in the dark themes; the full run to the
            // accent does not (3.59:1 in the violet theme's dark mode).
            expect(style.replace(/\s+/g, ' ')).toMatch(
                /color-mix\(in oklab, var\(--primary\) 65%, var\(--brand-alt\)\)/,
            );
            expect(root(container).classList).toContain('text-primary-foreground');
        });

        it('names no fixed palette colour and carries no dark: variant', () => {
            const { container } = render(<RecordAvatar initials="NH" />);

            const classes = Array.from(root(container).classList);
            expect(classes).not.toContain('text-white');
            expect(classes.filter((c) => c.startsWith('dark:'))).toEqual([]);
            expect(root(container).getAttribute('style')).not.toMatch(/#[0-9a-f]{3,6}|rgb/i);
        });
    });

    describe('attributes', () => {
        it('lets a consumer class win through tailwind-merge', () => {
            const { container } = render(<RecordAvatar initials="NH" className="rounded-none" />);
            const classes = Array.from(root(container).classList);

            expect(classes).toContain('rounded-none');
            expect(classes).not.toContain('rounded-xl');
        });

        it('lands a data attribute and an aria-label on the root', () => {
            const { container } = render(
                <RecordAvatar initials="NH" data-extra="1" aria-label="Customer" />,
            );

            expect(root(container).getAttribute('data-extra')).toBe('1');
            expect(root(container).getAttribute('aria-label')).toBe('Customer');
        });

        it('does not let a consumer overwrite data-slot', () => {
            const { container } = render(
                <RecordAvatar initials="NH" {...({ 'data-slot': 'other' } as object)} />,
            );

            expect(root(container).getAttribute('data-slot')).toBe('record-avatar');
        });
    });
});
