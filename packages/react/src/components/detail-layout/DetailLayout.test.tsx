import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DetailLayout } from './DetailLayout';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

/** `matchMedia` answering every width query with `wide`. */
function stubMedia(wide: boolean): void {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            matches: wide,
            media,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );
}

const layout = (props: Partial<Parameters<typeof DetailLayout>[0]> = {}) =>
    render(
        <DetailLayout nav={<nav aria-label="On this page">Contact</nav>} {...props}>
            <section>Mara Linden</section>
        </DetailLayout>,
    );
const root = (container: HTMLElement) => container.firstElementChild as HTMLElement;

describe('DetailLayout', () => {
    it('keeps the nav before the main in the DOM', () => {
        for (const wide of [true, false]) {
            stubMedia(wide);
            const { container, unmount } = layout();
            const children = [...root(container).children].map((child) =>
                child.getAttribute('data-slot'),
            );
            expect(children).toEqual(['detail-layout-nav', 'detail-layout-main']);
            unmount();
        }
    });

    it('renders one branch', () => {
        stubMedia(true);
        const wide = layout();
        expect([...root(wide.container).classList]).toEqual(
            expect.arrayContaining(['grid', 'grid-cols-[200px_minmax(0,1fr)]', 'gap-7']),
        );
        expect(wide.container.querySelectorAll('[data-slot="detail-layout-nav"]')).toHaveLength(1);
        wide.unmount();

        stubMedia(false);
        const narrow = layout();
        expect([...root(narrow.container).classList]).toEqual([
            'grid',
            'grid-cols-[minmax(0,1fr)]',
            'gap-4',
        ]);
        expect(narrow.container.querySelectorAll('[data-slot="detail-layout-nav"]')).toHaveLength(
            1,
        );
    });

    it('sticks the nav column only when wide', () => {
        stubMedia(true);
        const wide = layout();
        const column = wide.container.querySelector('[data-slot="detail-layout-nav"]')!;
        expect(column.classList.contains('sticky')).toBe(true);
        expect(column.classList.contains('top-[calc(var(--brix-frame-bar-height,0px)+8px)]')).toBe(
            true,
        );
        wide.unmount();

        stubMedia(false);
        const narrow = layout();
        expect(
            narrow.container
                .querySelector('[data-slot="detail-layout-nav"]')!
                .classList.contains('sticky'),
        ).toBe(false);
    });

    it('stacks below the breakpoint it is given', () => {
        const matchMedia = vi.fn((media: string) => ({
            matches: false,
            media,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        }));
        vi.stubGlobal('matchMedia', matchMedia);
        layout({ stackBelow: 'md' });
        expect(matchMedia).toHaveBeenCalledWith('(min-width: 768px)');
    });

    it('draws no nav column without a nav, and takes a className on the root', () => {
        stubMedia(true);
        const { container } = render(<DetailLayout className="px-4">Mara Linden</DetailLayout>);
        expect(container.querySelector('[data-slot="detail-layout-nav"]')).toBeNull();
        expect(root(container).getAttribute('data-slot')).toBe('detail-layout');
        expect(root(container).classList.contains('px-4')).toBe(true);
        expect([...container.querySelector('[data-slot="detail-layout-main"]')!.classList]).toEqual(
            ['min-w-0'],
        );
    });
    it('draws no nav column for a nav that renders nothing', () => {
        stubMedia(true);
        for (const nav of ['', '  ', [], <></>]) {
            const { container, unmount } = render(
                <DetailLayout nav={nav}>Mara Linden</DetailLayout>,
            );
            expect(container.querySelector('[data-slot="detail-layout-nav"]')).toBeNull();
            unmount();
        }
    });

    it('keeps the stacked column from growing past the page', () => {
        stubMedia(false);
        const { container } = render(<DetailLayout nav={<nav />}>Mara Linden</DetailLayout>);
        const root = container.querySelector('[data-slot="detail-layout"]')!;
        expect(root.classList).toContain('grid-cols-[minmax(0,1fr)]');
        expect(root.querySelector('[data-slot="detail-layout-nav"]')!.classList).toContain(
            'min-w-0',
        );
    });
});
