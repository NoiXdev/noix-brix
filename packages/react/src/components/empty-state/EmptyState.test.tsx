import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { stateToneClasses } from '../badge';
import { EmptyState } from './EmptyState';

afterEach(cleanup);

const VARIANTS = ['empty', 'no-results', 'error', 'no-access', 'not-found'] as const;

const part = (container: HTMLElement, name: string): HTMLElement | null =>
    container.querySelector(`[data-slot="empty-state-${name}"]`);
const root = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-slot="empty-state"]')!;

/** The path data of the glyph, which is what tells one variant's drawing from another. */
const glyph = (container: HTMLElement): string =>
    [...part(container, 'tile')!.querySelectorAll('path, circle, polyline, rect')]
        .map(
            (el) => el.getAttribute('d') ?? el.getAttribute('points') ?? el.getAttribute('r') ?? '',
        )
        .join('|');

describe('EmptyState', () => {
    it("draws each variant's glyph, words and tile", () => {
        const words = {
            empty: ['Nothing here yet', 'Entries appear here as soon as they are added.'],
            'no-results': ['Nothing matches', 'Nothing matches the current filters.'],
            error: [
                'This could not be loaded',
                'Something went wrong. Nothing that was open has changed.',
            ],
            'no-access': ['No access', 'Ask whoever manages it to share it.'],
            'not-found': ['Not found', 'It may have been moved or deleted.'],
        } as const;
        const glyphs = new Set<string>();
        for (const variant of VARIANTS) {
            const { container } = render(<EmptyState variant={variant} />);
            expect(root(container).getAttribute('data-variant')).toBe(variant);
            expect(part(container, 'title')!.textContent).toBe(words[variant][0]);
            expect(part(container, 'description')!.textContent).toBe(words[variant][1]);
            glyphs.add(glyph(container));
            const tile = [...part(container, 'tile')!.classList];
            if (variant === 'error') {
                for (const c of stateToneClasses.danger.split(' ')) expect(tile).toContain(c);
            } else {
                expect(tile).toEqual(expect.arrayContaining(['bg-muted', 'text-muted-foreground']));
            }
            cleanup();
        }
        expect(glyphs.size).toBe(4);
        const a = render(<EmptyState variant="no-results" />);
        const b = render(<EmptyState variant="not-found" />);
        expect(glyph(a.container)).toBe(glyph(b.container));
    });

    it('defaults to the empty variant at block size', () => {
        const { container } = render(<EmptyState />);
        expect(root(container).getAttribute('data-variant')).toBe('empty');
        expect(root(container).getAttribute('data-size')).toBe('block');
        expect([...root(container).classList]).toEqual(
            expect.arrayContaining(['grid', 'justify-items-center', 'gap-1.5', 'text-center']),
        );
    });

    it('takes its words from the label contract', () => {
        const { container } = render(
            <UiLabelsProvider
                labels={{
                    emptyStateEmptyTitle: 'Noch nichts vorhanden',
                    emptyStateEmptyText: 'Einträge erscheinen hier.',
                    emptyStateResetFilters: 'Filter zurücksetzen',
                    emptyStateNoResultsTitle: 'Keine Treffer',
                }}
            >
                <div data-testid="a">
                    <EmptyState />
                </div>
                <div data-testid="b">
                    <EmptyState variant="no-results" onReset={() => {}} />
                </div>
            </UiLabelsProvider>,
        );
        const a = container.querySelector<HTMLElement>('[data-testid="a"]')!;
        const b = container.querySelector<HTMLElement>('[data-testid="b"]')!;
        expect(part(a, 'title')!.textContent).toBe('Noch nichts vorhanden');
        expect(part(a, 'description')!.textContent).toBe('Einträge erscheinen hier.');
        expect(part(b, 'title')!.textContent).toBe('Keine Treffer');
        expect(b.querySelector('button')!.textContent).toBe('Filter zurücksetzen');
    });

    it('overrides the title and the description', () => {
        const { container } = render(
            <EmptyState
                title="No jobs yet"
                description={
                    <>
                        <i>Rich</i> words
                    </>
                }
            />,
        );
        expect(part(container, 'title')!.textContent).toBe('No jobs yet');
        expect(part(container, 'description')!.innerHTML).toContain('<i>Rich</i>');
    });

    it('falls back to the variant when an override holds nothing', () => {
        for (const nothing of [null, undefined, false, '', '  ', <></>]) {
            const { container } = render(
                <EmptyState title={nothing} description={nothing} icon={nothing} />,
            );
            expect(part(container, 'title')!.textContent).toBe('Nothing here yet');
            expect(part(container, 'description')!.textContent).toBe(
                'Entries appear here as soon as they are added.',
            );
            expect(part(container, 'tile')!.querySelector('svg')).not.toBeNull();
            cleanup();
        }
    });

    it('replaces the glyph from the icon prop', () => {
        const { container } = render(<EmptyState icon={<i data-testid="mine">!</i>} />);
        expect(part(container, 'tile')!.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(part(container, 'tile')!.querySelector('svg')).toBeNull();
    });

    it('draws the title as a real heading', () => {
        const block = render(<EmptyState />);
        expect(part(block.container, 'title')!.tagName).toBe('H3');
        cleanup();
        const page = render(<EmptyState size="page" />);
        expect(part(page.container, 'title')!.tagName).toBe('H1');
        const pageClasses = part(page.container, 'title')!.className;
        cleanup();
        const named = render(<EmptyState size="page" titleAs="h2" />);
        expect(part(named.container, 'title')!.tagName).toBe('H2');
        expect(part(named.container, 'title')!.className).toBe(pageClasses);
        cleanup();
        const asDiv = render(<EmptyState titleAs="div" />);
        expect(part(asDiv.container, 'title')!.tagName).toBe('DIV');
    });

    it('draws reset only for no-results with a handler', () => {
        const reset = vi.fn();
        const { container } = render(<EmptyState variant="no-results" onReset={reset} />);
        const buttons = container.querySelectorAll('button');
        expect(buttons).toHaveLength(1);
        expect(buttons[0]!.textContent).toBe('Reset filters');
        fireEvent.click(buttons[0]!);
        expect(reset).toHaveBeenCalledTimes(1);
        cleanup();

        expect(
            render(<EmptyState variant="no-results" />).container.querySelector('button'),
        ).toBeNull();
        cleanup();
        for (const variant of ['empty', 'error', 'no-access', 'not-found'] as const) {
            const { container: c } = render(<EmptyState variant={variant} onReset={reset} />);
            expect(c.querySelector('button')).toBeNull();
            cleanup();
        }
    });

    it('draws retry only for error with a handler', () => {
        const retry = vi.fn();
        const { container } = render(<EmptyState variant="error" onRetry={retry} />);
        const buttons = container.querySelectorAll('button');
        expect(buttons).toHaveLength(1);
        expect(buttons[0]!.textContent).toBe('Try again');
        expect(buttons[0]!.querySelector('svg')).not.toBeNull();
        fireEvent.click(buttons[0]!);
        expect(retry).toHaveBeenCalledTimes(1);
        cleanup();

        expect(render(<EmptyState variant="error" />).container.querySelector('button')).toBeNull();
        cleanup();
        for (const variant of ['empty', 'no-results', 'no-access', 'not-found'] as const) {
            const { container: c } = render(<EmptyState variant={variant} onRetry={retry} />);
            expect(c.querySelector('button')).toBeNull();
            cleanup();
        }
    });

    it("places the caller's actions after the built-in one", () => {
        const { container } = render(
            <EmptyState
                variant="error"
                onRetry={() => {}}
                actions={<a href="#back">Back to jobs</a>}
            />,
        );
        const row = part(container, 'actions')!;
        expect([...row.classList]).toEqual(
            expect.arrayContaining(['mt-2.5', 'flex', 'flex-wrap', 'justify-center', 'gap-2']),
        );
        expect([...row.children].map((el) => el.tagName)).toEqual(['BUTTON', 'A']);
    });

    it('draws no actions row when empty', () => {
        expect(part(render(<EmptyState />).container, 'actions')).toBeNull();
        cleanup();
        for (const nothing of [null, undefined, false, '', ' ', <></>]) {
            expect(part(render(<EmptyState actions={nothing} />).container, 'actions')).toBeNull();
            cleanup();
        }
        // a handler for the wrong variant draws nothing either
        expect(part(render(<EmptyState onRetry={() => {}} />).container, 'actions')).toBeNull();
    });

    it('uses the page size', () => {
        const { container } = render(<EmptyState size="page" variant="error" onRetry={() => {}} />);
        expect(root(container).getAttribute('data-size')).toBe('page');
        expect([...root(container).classList]).toContain('py-[72px]');
        expect([...part(container, 'tile')!.classList]).toEqual(
            expect.arrayContaining(['size-14', 'rounded-2xl', '[&_svg]:size-[26px]']),
        );
        expect([...part(container, 'title')!.classList]).toContain('text-xl');
        expect([...part(container, 'description')!.classList]).toContain('text-sm');
        const button = container.querySelector('button')!;
        expect([...button.classList]).toContain('bg-primary');
        expect([...button.classList]).not.toContain('h-7');
        cleanup();

        const block = render(<EmptyState variant="error" onRetry={() => {}} />).container;
        expect([...root(block).classList]).toContain('py-8');
        expect([...part(block, 'tile')!.classList]).toEqual(
            expect.arrayContaining(['size-11', 'rounded-xl', '[&_svg]:size-5']),
        );
        expect([...part(block, 'title')!.classList]).toContain('text-[15px]');
        expect([...block.querySelector('button')!.classList]).toContain('h-7');
        expect([...block.querySelector('button')!.classList]).not.toContain('bg-primary');
    });

    it('wraps a long title inside the block', () => {
        const { container } = render(<EmptyState title={'x'.repeat(200)} />);
        expect([...part(container, 'title')!.classList]).toContain('[overflow-wrap:anywhere]');
        expect([...part(container, 'description')!.classList]).toEqual(
            expect.arrayContaining(['max-w-[44ch]', '[overflow-wrap:anywhere]']),
        );
    });

    it('has no role and no live region', () => {
        const { container } = render(<EmptyState variant="error" onRetry={() => {}} />);
        expect(root(container).getAttribute('role')).toBeNull();
        expect(container.querySelector('[role]')).toBeNull();
        expect(container.querySelector('[aria-live]')).toBeNull();
    });

    it("merges the caller's class and keeps its attributes", () => {
        const { container } = render(
            <EmptyState className="py-2" data-testid="mine" role="status" />,
        );
        expect([...root(container).classList]).toContain('py-2');
        expect([...root(container).classList]).not.toContain('py-8');
        expect(root(container).getAttribute('data-testid')).toBe('mine');
        expect(root(container).getAttribute('role')).toBe('status');
    });

    describe('hideTitle', () => {
        const HEADINGS = 'h1, h2, h3, h4, h5, h6, [role="heading"]';

        for (const size of ['block', 'page'] as const) {
            it(`draws no title and no heading at ${size} size, whatever asks for one`, () => {
                const { container } = render(
                    <EmptyState
                        size={size}
                        hideTitle
                        title={<span>No bikes on the bench</span>}
                        titleAs="h2"
                        description="Booked repairs land here."
                        onReset={() => {}}
                        actions={<a href="#">Book a repair</a>}
                    />,
                );
                expect(part(container, 'title')).toBeNull();
                expect(container.querySelector(HEADINGS)).toBeNull();
                expect(container.textContent).not.toContain('No bikes on the bench');
                expect(part(container, 'tile')).not.toBeNull();
                expect(part(container, 'description')!.textContent).toBe(
                    'Booked repairs land here.',
                );
                expect(part(container, 'actions')!.querySelector('a')!.textContent).toBe(
                    'Book a repair',
                );
            });
        }

        it("draws the built-in button and the variant's description without a title", () => {
            const { container } = render(
                <EmptyState variant="error" hideTitle onRetry={() => {}} />,
            );
            expect(part(container, 'title')).toBeNull();
            expect(part(container, 'description')!.textContent).toBe(
                'Something went wrong. Nothing that was open has changed.',
            );
            expect(part(container, 'actions')!.querySelector('button')!.textContent).toBe(
                'Try again',
            );
        });

        it("still draws the variant's title for a blank title without hideTitle", () => {
            for (const title of ['', false] as const) {
                const { container } = render(<EmptyState title={title} />);
                expect(part(container, 'title')!.tagName).toBe('H3');
                expect(part(container, 'title')!.textContent).toBe('Nothing here yet');
                cleanup();
            }
            const { container } = render(<EmptyState title="" hideTitle={false} />);
            expect(part(container, 'title')!.textContent).toBe('Nothing here yet');
        });
    });
});
