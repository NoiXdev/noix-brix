import { cleanup, fireEvent, render } from '@testing-library/react';
import { Profiler } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { FilePreview } from './FilePreview';

afterEach(cleanup);

/** Every class on every element of the rendered tree, as one flat list. */
function allClasses(container: HTMLElement): string[] {
    const root = container.firstElementChild!;
    return [root, ...root.querySelectorAll('*')].flatMap((el) => [...el.classList]);
}

const root = (container: HTMLElement): HTMLElement => container.firstElementChild as HTMLElement;

describe('FilePreview', () => {
    it('renders an img with the preview URL when one is set', () => {
        const { container } = render(
            <FilePreview previewUrl="https://example.test/preview.jpg" hasFile />,
        );
        expect(container.querySelector('img')!.getAttribute('src')).toBe(
            'https://example.test/preview.jpg',
        );
    });

    it('renders the pending placeholder when a file exists but has no preview yet', () => {
        const { container } = render(<FilePreview previewUrl={null} hasFile />);
        expect(container.querySelector('img')).toBeNull();
        expect(container.textContent).toContain('Preview is being created');
    });

    it('keeps the pending copy verbatim when no label is passed', () => {
        const { container } = render(<FilePreview previewUrl={null} hasFile />);
        expect(container.textContent).toBe('Preview is being created…');
    });

    it('renders a caller-supplied pending label', () => {
        const { container } = render(
            <FilePreview previewUrl={null} hasFile label="Thumbnail on its way…" />,
        );
        expect(container.textContent).toBe('Thumbnail on its way…');
        expect(container.textContent).not.toContain('Preview is being created');
    });

    it('renders nothing when there is no file', () => {
        const { container } = render(<FilePreview previewUrl={null} hasFile={false} />);
        expect(container.querySelector('img')).toBeNull();
        expect(container.textContent!.trim()).toBe('');
        expect(container.firstElementChild).toBeNull();
    });

    it('renders nothing without hasFile, even when there is a picture', () => {
        const { container } = render(<FilePreview previewUrl="https://example.test/p.jpg" />);
        expect(container.firstElementChild).toBeNull();
    });

    it('falls back to the pending placeholder when the image fails to load', () => {
        const { container } = render(
            <FilePreview previewUrl="https://example.test/broken.jpg" hasFile />,
        );
        fireEvent.error(container.querySelector('img')!);
        expect(container.querySelector('img')).toBeNull();
        expect(container.textContent).toContain('Preview is being created');
    });

    // A fresh URL for the same file gets a fresh chance: the thumbnail job may have
    // written it by now.
    it('tries the image again when the preview URL changes after a failure', () => {
        const { container, rerender } = render(
            <FilePreview previewUrl="https://example.test/broken.jpg" hasFile />,
        );
        fireEvent.error(container.querySelector('img')!);
        rerender(<FilePreview previewUrl="https://example.test/fixed.jpg" hasFile />);
        expect(container.querySelector('img')!.getAttribute('src')).toBe(
            'https://example.test/fixed.jpg',
        );
    });

    // `rerender` runs inside act, so the end state alone cannot tell an adjustment during
    // render from an effect that resets afterwards. The number of commits can: the effect
    // version commits the stale pending frame first and the corrected tree second.
    it('never draws the old failure for the new URL, not even for one commit', () => {
        const commits: string[] = [];
        const tree = (url: string) => (
            <Profiler
                id="preview"
                onRender={() => commits.push(containerRef.current?.textContent ?? '')}
            >
                <FilePreview previewUrl={url} hasFile />
            </Profiler>
        );
        const containerRef: { current: HTMLElement | null } = { current: null };
        const { container, rerender } = render(tree('https://example.test/broken.jpg'));
        containerRef.current = container;
        fireEvent.error(container.querySelector('img')!);
        expect(container.textContent).toContain('Preview is being created');

        commits.length = 0;
        rerender(tree('https://example.test/fixed.jpg'));

        expect(commits).toHaveLength(1);
        expect(container.querySelector('img')!.getAttribute('src')).toBe(
            'https://example.test/fixed.jpg',
        );
    });

    it('gives the same URL a fresh chance after another one in between', () => {
        const { container, rerender } = render(
            <FilePreview previewUrl="https://example.test/a.jpg" hasFile />,
        );
        fireEvent.error(container.querySelector('img')!);
        rerender(<FilePreview previewUrl={null} hasFile />);
        rerender(<FilePreview previewUrl="https://example.test/a.jpg" hasFile />);
        expect(container.querySelector('img')).not.toBeNull();
    });

    it('labels the picture with the given alt text', () => {
        const { container } = render(
            <FilePreview previewUrl="https://example.test/p.jpg" hasFile alt="Frame, front" />,
        );
        expect(container.querySelector('img')!.getAttribute('alt')).toBe('Frame, front');
    });

    it('leaves the picture unnamed when no alt is given', () => {
        const { container } = render(
            <FilePreview previewUrl="https://example.test/p.jpg" hasFile />,
        );
        expect(container.querySelector('img')!.getAttribute('alt')).toBe('');
    });

    it('renders a circular container when round is true', () => {
        const { container } = render(
            <FilePreview previewUrl="https://example.test/preview.jpg" hasFile round />,
        );
        expect(root(container).classList).toContain('rounded-full');
        expect(root(container).classList).not.toContain('rounded-lg');
    });

    it('keeps the rectangular container when round is absent', () => {
        const { container } = render(
            <FilePreview previewUrl="https://example.test/preview.jpg" hasFile />,
        );
        expect(root(container).classList).toContain('rounded-lg');
        expect(root(container).classList).not.toContain('rounded-full');
    });

    describe('colour', () => {
        const cases = [
            ['a picture', { previewUrl: 'https://example.test/p.jpg', hasFile: true }],
            ['a pending file', { previewUrl: null, hasFile: true }],
            [
                'a round picture',
                { previewUrl: 'https://example.test/p.jpg', hasFile: true, round: true },
            ],
            ['a round pending file', { previewUrl: null, hasFile: true, round: true }],
        ] as const;

        it.each(cases)('uses no fixed palette colour for %s', (_name, props) => {
            const { container } = render(<FilePreview {...props} />);
            expect(
                allClasses(container).filter((c) =>
                    /(^|:)(bg|text|border|border-t|ring)-(white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)/.test(
                        c,
                    ),
                ),
            ).toEqual([]);
        });

        // Every role flips between light and dark by itself, so a `dark:` twin restates one.
        it.each(cases)('carries no dark: variant for %s', (_name, props) => {
            const { container } = render(<FilePreview {...props} />);
            expect(allClasses(container).filter((c) => c.startsWith('dark:'))).toEqual([]);
        });

        it('sits the picture on a muted well, which shows through a transparent image', () => {
            const { container } = render(
                <FilePreview previewUrl="https://example.test/p.jpg" hasFile />,
            );
            expect(root(container).classList).toContain('bg-muted');
        });

        it('draws the pending frame and its words in the roles, and the spinner in the primary', () => {
            const { container } = render(<FilePreview previewUrl={null} hasFile />);
            const frame = container.querySelectorAll('div')[1]!;
            expect(frame.classList).toContain('border-muted-foreground');
            expect(frame.classList).toContain('text-muted-foreground');
            const spinner = container.querySelector('span')!;
            expect(spinner.classList).toContain('border-t-primary');
            expect(spinner.classList).toContain('border-border');
        });
    });

    describe('attributes', () => {
        it('lets a consumer class win through tailwind-merge', () => {
            const { container } = render(
                <FilePreview previewUrl={null} hasFile className="rounded-none" />,
            );
            expect(root(container).classList).toContain('rounded-none');
            expect(root(container).classList).not.toContain('rounded-lg');
        });

        it('lands a data attribute on the root', () => {
            const { container } = render(<FilePreview previewUrl={null} hasFile data-extra="1" />);
            expect(root(container).getAttribute('data-extra')).toBe('1');
        });
    });
});
