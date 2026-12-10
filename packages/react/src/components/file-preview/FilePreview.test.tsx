import { cleanup, fireEvent, render } from '@testing-library/react';
import { Profiler, StrictMode, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
            // The words are --foreground on the --muted well, the gated neutral pair: the
            // muted ink read 4.35 there in kingfisher light.
            expect(frame.classList).toContain('text-foreground');
            expect(frame.classList).not.toContain('text-muted-foreground');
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

    // A just-picked file shows at once, from an object URL the component makes and revokes.
    describe('a just-picked file', () => {
        const realCreate = URL.createObjectURL;
        const realRevoke = URL.revokeObjectURL;
        let made = 0;
        const png = (name: string): File => new File(['x'], name, { type: 'image/png' });
        const stored = 'https://workshop.example.test/thumbs/wheel.jpg';
        const src = (c: HTMLElement): string | null =>
            c.querySelector('img')?.getAttribute('src') ?? null;

        beforeEach(() => {
            made = 0;
            URL.createObjectURL = vi.fn(() => `blob:${++made}`);
            URL.revokeObjectURL = vi.fn();
        });

        afterEach(() => {
            URL.createObjectURL = realCreate;
            URL.revokeObjectURL = realRevoke;
        });

        it('shows a just-picked image at once', () => {
            const { container } = render(<FilePreview previewUrl={null} file={png('wheel.png')} />);
            expect(src(container)).toBe('blob:1');
            expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
        });

        it('gives the local picture the same classes and alt as the stored one', () => {
            const local = render(
                <FilePreview previewUrl={null} file={png('wheel.png')} alt="Front wheel" />,
            ).container.querySelector('img')!;
            const remote = render(
                <FilePreview previewUrl={stored} hasFile alt="Front wheel" />,
            ).container.querySelector('img')!;
            expect([...local.classList]).toEqual([...remote.classList]);
            expect(local.getAttribute('alt')).toBe('Front wheel');
        });

        it('switches to the stored picture when it arrives', () => {
            const file = png('wheel.png');
            const { container, rerender } = render(<FilePreview previewUrl={null} file={file} />);
            rerender(<FilePreview previewUrl={stored} file={file} />);
            expect(src(container)).toBe(stored);
        });

        it('falls back to the local picture while the stored one fails', () => {
            const { container } = render(
                <FilePreview previewUrl={stored} file={png('wheel.png')} />,
            );
            expect(src(container)).toBe(stored);
            fireEvent.error(container.querySelector('img')!);
            expect(src(container)).toBe('blob:1');
        });

        it('draws the pending frame when the local picture fails as well', () => {
            const { container } = render(
                <FilePreview previewUrl={stored} file={png('wheel.png')} />,
            );
            fireEvent.error(container.querySelector('img')!);
            fireEvent.error(container.querySelector('img')!);
            expect(container.querySelector('img')).toBeNull();
            expect(container.textContent).toContain('Preview is being created');
        });

        it('revokes the object URL on a new file, on null and on unmount', () => {
            const { container, rerender, unmount } = render(
                <FilePreview previewUrl={null} file={png('wheel.png')} />,
            );
            rerender(<FilePreview previewUrl={null} file={png('saddle.png')} />);
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
            expect(src(container)).toBe('blob:2');
            rerender(<FilePreview previewUrl={null} file={null} />);
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:2');
            rerender(<FilePreview previewUrl={null} file={png('tyre.png')} />);
            unmount();
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:3');
            expect(URL.revokeObjectURL).toHaveBeenCalledTimes(3);
        });

        it('never revokes the URL it is showing', () => {
            const file = png('wheel.png');
            const { container, rerender } = render(<FilePreview previewUrl={null} file={file} />);
            rerender(<FilePreview previewUrl={null} file={file} label="Thumbnail on its way…" />);
            expect(URL.revokeObjectURL).not.toHaveBeenCalled();
            expect(src(container)).toBe('blob:1');
        });

        it('makes one object URL per file under StrictMode', () => {
            const file = png('wheel.png');
            const { container, unmount } = render(
                <StrictMode>
                    <FilePreview previewUrl={null} file={file} />
                </StrictMode>,
            );
            const createMock = vi.mocked(URL.createObjectURL);
            const revokeMock = vi.mocked(URL.revokeObjectURL);
            const created = createMock.mock.results.map((r) => r.value as string);
            const revoked = revokeMock.mock.calls.map((c) => c[0]);
            const shown = src(container)!;
            expect(created).toContain(shown);
            expect(created.filter((u) => !revoked.includes(u))).toEqual([shown]);
            unmount();
            const revokedAfter = revokeMock.mock.calls.map((c) => c[0]);
            expect(created.every((u) => revokedAfter.includes(u))).toBe(true);
        });

        /** What each commit drew: its text and the picture's address, read as it commits. */
        function recorded() {
            const commits: { text: string; src: string | null }[] = [];
            const box: { current: HTMLElement | null } = { current: null };
            const tree = (file: File | null) => (
                <Profiler
                    id="preview"
                    onRender={() =>
                        box.current &&
                        commits.push({ text: box.current.textContent ?? '', src: src(box.current) })
                    }
                >
                    <FilePreview previewUrl={null} file={file} />
                </Profiler>
            );
            return { commits, box, tree };
        }

        it('commits no pending frame before the picked image', () => {
            const { commits, box, tree } = recorded();
            const view = render(tree(null));
            box.current = view.container;
            view.rerender(tree(png('wheel.png')));
            expect(commits.length).toBeGreaterThan(0);
            expect(commits.some((commit) => commit.text.includes('Preview is being created'))).toBe(
                false,
            );
            expect(src(view.container)).toBe('blob:1');
        });

        it('never draws a revoked URL when the same file comes back', () => {
            const file = png('wheel.png');
            const { commits, box, tree } = recorded();
            const view = render(tree(file));
            box.current = view.container;
            view.rerender(tree(null));
            expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
            commits.length = 0;
            view.rerender(tree(file));
            expect(commits.map((commit) => commit.src)).not.toContain('blob:1');
            expect(src(view.container)).toBe('blob:2');
        });

        it('draws the pending frame for a file that is no image', () => {
            const pdf = new File(['x'], 'invoice.pdf', { type: 'application/pdf' });
            const { container } = render(<FilePreview previewUrl={null} file={pdf} />);
            expect(container.querySelector('img')).toBeNull();
            expect(container.textContent).toBe('Preview is being created…');
            expect(URL.createObjectURL).not.toHaveBeenCalled();
        });

        it('draws nothing without a file, as before', () => {
            const { container } = render(<FilePreview previewUrl={null} file={null} />);
            expect(container.firstElementChild).toBeNull();
            expect(URL.createObjectURL).not.toHaveBeenCalled();
        });
    });

    // Stage 3d: three sizes and a file's type. Without the new props the frame is BASE's.
    describe('sizes and a type label', () => {
        const stored = 'https://example.test/p.jpg';
        const frame = (props: Partial<ComponentProps<typeof FilePreview>>) =>
            root(render(<FilePreview previewUrl={stored} hasFile {...props} />).container);

        it('draws what it drew without the new props', () => {
            const html = (props: ComponentProps<typeof FilePreview>) => {
                const { container, unmount } = render(<FilePreview hasFile {...props} />);
                const out = container.innerHTML;
                unmount();
                return out;
            };
            expect(html({ previewUrl: stored })).toMatchInlineSnapshot(
                `"<div class="bg-muted relative shrink-0 overflow-hidden h-40 w-[120px] rounded-lg"><img alt="" class="h-full w-full object-cover" src="https://example.test/p.jpg"></div>"`,
            );
            expect(html({ previewUrl: stored, round: true })).toMatchInlineSnapshot(
                `"<div class="bg-muted relative shrink-0 overflow-hidden h-20 w-20 rounded-full"><img alt="" class="h-full w-full object-cover" src="https://example.test/p.jpg"></div>"`,
            );
            expect(html({ previewUrl: null })).toMatchInlineSnapshot(
                `"<div class="bg-muted relative shrink-0 overflow-hidden h-40 w-[120px] rounded-lg"><div class="text-foreground border-muted-foreground flex h-full w-full flex-col items-center justify-center gap-2.5 border border-dashed px-2 text-center text-[11px]"><span class="border-border border-t-primary h-6 w-6 animate-spin rounded-full border-2 motion-reduce:animate-none"></span><span>Preview is being created…</span></div></div>"`,
            );
            expect(html({ previewUrl: null, round: true })).toMatchInlineSnapshot(
                `"<div class="bg-muted relative shrink-0 overflow-hidden h-20 w-20 rounded-full"><div class="text-foreground border-muted-foreground flex h-full w-full flex-col items-center justify-center gap-2.5 border border-dashed px-2 text-center text-[11px]"><span class="border-border border-t-primary h-6 w-6 animate-spin rounded-full border-2 motion-reduce:animate-none"></span><span>Preview is being created…</span></div></div>"`,
            );
        });

        it('draws md as today when the size is given', () => {
            expect(frame({ size: 'md' }).className).toBe(frame({}).className);
            expect(frame({ size: 'md', round: true }).className).toBe(
                frame({ round: true }).className,
            );
        });

        it('draws sm at 40 by 40 with a 6px radius, and round at 32', () => {
            expect(frame({ size: 'sm' }).classList).toContain('size-10');
            expect(frame({ size: 'sm' }).classList).toContain('rounded-[6px]');
            expect(frame({ size: 'sm', round: true }).classList).toContain('size-8');
            expect(frame({ size: 'sm', round: true }).classList).toContain('rounded-full');
        });

        it('draws lg at 180 by 240 with a 10px radius, and round at 120', () => {
            const lg = frame({ size: 'lg' }).className;
            expect(lg).toMatch(/w-\[180px\].*h-\[240px\]|h-\[240px\].*w-\[180px\]/);
            expect(lg).toContain('rounded-[10px]');
            expect(frame({ size: 'lg', round: true }).classList).toContain('size-[120px]');
        });

        it("draws the spinner alone at sm, the words as the frame's name", () => {
            const { container } = render(
                <FilePreview previewUrl={null} hasFile size="sm" label="Preparing…" />,
            );
            const pending = container.querySelector('[role="img"]')!;
            expect(pending.getAttribute('aria-label')).toBe('Preparing…');
            expect(container.textContent).toBe('');
            expect(pending.querySelector('span')!.classList).toContain('animate-spin');
        });

        it("draws a document's type from its MIME type in place of the spinner", () => {
            const { container } = render(
                <FilePreview previewUrl={null} hasFile type="application/pdf" />,
            );
            expect(container.textContent).toBe('PDF');
            expect(container.querySelector('.animate-spin')).toBeNull();
            const label = container.querySelectorAll('div')[1]!;
            expect(label.classList).toContain('text-foreground');
            expect(label.classList).toContain('text-[11px]');
            expect(label.classList).toContain('font-bold');
        });

        it("draws the type from the name's extension, 12px at sm", () => {
            const { container } = render(
                <FilePreview previewUrl={null} hasFile name="quote-job-1042.pdf" size="sm" />,
            );
            expect(container.textContent).toBe('PDF');
            expect(container.querySelectorAll('div')[1]!.classList).toContain('text-xs');
        });

        it('keeps the pending frame for an image whose picture is not there yet', () => {
            for (const props of [
                { type: 'image/jpeg' },
                { name: 'rear-hub-crack.jpg' },
                { name: 'notes' },
            ]) {
                const { container, unmount } = render(
                    <FilePreview previewUrl={null} hasFile {...props} />,
                );
                expect(container.textContent).toBe('Preview is being created…');
                unmount();
            }
        });

        it('shows a stored picture of a document rather than its type', () => {
            const el = frame({ type: 'application/pdf' });
            expect(el.querySelector('img')!.getAttribute('src')).toBe(stored);
        });
    });

    describe('the type in the frame, as the page draws it', () => {
        const typed = (props: Partial<ComponentProps<typeof FilePreview>>) =>
            render(<FilePreview previewUrl={null} hasFile {...props} />).container;

        it('draws a file glyph above the word at md and lg, at the page sizes', () => {
            const md = typed({ type: 'application/pdf' });
            const mdLabel = md.querySelectorAll('div')[1]!;
            expect([...mdLabel.classList]).toEqual(
                expect.arrayContaining(['text-[11px]', 'font-bold', 'tracking-[.04em]']),
            );
            const mdGlyph = mdLabel.querySelector('svg')!;
            expect(mdGlyph.classList).toContain('size-[22px]');
            expect(mdGlyph.classList).toContain('text-muted-foreground');
            expect(mdLabel.textContent).toBe('PDF');
            cleanup();
            const lg = typed({ type: 'application/pdf', size: 'lg' });
            const lgLabel = lg.querySelectorAll('div')[1]!;
            expect(lgLabel.classList).toContain('text-[13px]');
            expect(lgLabel.querySelector('svg')!.classList).toContain('size-8');
        });

        it('draws the word alone at sm, 12px semibold, while it fits the frame', () => {
            const sm = typed({ name: 'parts.docx', size: 'sm' });
            const label = sm.querySelectorAll('div')[1]!;
            expect(label.textContent).toBe('DOCX');
            expect(label.classList).toContain('text-xs');
            expect(label.classList).toContain('font-semibold');
            expect(label.querySelector('svg')).toBeNull();
        });

        it('draws the glyph alone at sm for a word of five letters', () => {
            const sm = typed({ name: 'wheel.woff2', size: 'sm' });
            expect(sm.textContent).toBe('');
            expect(sm.querySelector('svg')).not.toBeNull();
            expect(sm.querySelector('.animate-spin')).toBeNull();
        });

        it('draws the glyph, not the spinner, for a document no short word names', () => {
            const el = typed({ name: 'backup', type: 'application/octet-stream' });
            expect(el.textContent).toBe('');
            expect(el.querySelector('svg')).not.toBeNull();
            expect(el.querySelector('.animate-spin')).toBeNull();
        });
    });

    describe('settled: no picture is on its way', () => {
        it('draws an image with no picture as its type, never the spinner', () => {
            const { container } = render(
                <FilePreview previewUrl={null} hasFile settled name="rear-hub-crack.jpg" />,
            );
            expect(container.textContent).toBe('JPG');
            expect(container.querySelector('.animate-spin')).toBeNull();
        });

        it('draws the glyph for a file nothing names', () => {
            const { container } = render(
                <FilePreview previewUrl={null} hasFile settled size="sm" />,
            );
            expect(container.querySelector('svg')).not.toBeNull();
            expect(container.querySelector('.animate-spin')).toBeNull();
            expect(container.querySelector('[role="img"]')).toBeNull();
        });

        it('falls to the type at once when the picture fails to load', () => {
            const { container } = render(
                <FilePreview previewUrl="/thumbs/7" hasFile settled name="rear-hub-crack.jpg" />,
            );
            fireEvent.error(container.querySelector('img')!);
            expect(container.querySelector('img')).toBeNull();
            expect(container.textContent).toBe('JPG');
            expect(container.querySelector('.animate-spin')).toBeNull();
        });

        it('still shows the picture it is given', () => {
            const { container } = render(
                <FilePreview previewUrl="/thumbs/7" hasFile settled name="rear-hub-crack.jpg" />,
            );
            expect(container.querySelector('img')!.getAttribute('src')).toBe('/thumbs/7');
        });
    });
});
