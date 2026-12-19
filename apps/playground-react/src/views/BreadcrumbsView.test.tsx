import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BreadcrumbsView } from './BreadcrumbsView';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe('the breadcrumbs page', () => {
    it('the document dropped on a crumb says where it landed', () => {
        const { container } = render(<BreadcrumbsView />);
        const data: Record<string, string> = {};
        const transfer = {
            types: [] as string[],
            dropEffect: 'move',
            setData: (type: string, value: string) => {
                data[type] = value;
                transfer.types.push(type);
            },
            getData: (type: string) => data[type] ?? '',
            clearData: () => {},
            setDragImage: () => {},
        };
        const fire = (el: Element, type: string) => {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'dataTransfer', { value: transfer });
            act(() => {
                el.dispatchEvent(event);
            });
            return event;
        };
        fire(container.querySelector('[data-testid="bc-drop-document"]')!, 'dragstart');
        const crumb = [
            ...container.querySelectorAll('[data-testid="bc-drop"] [data-slot="breadcrumbs-link"]'),
        ].find((link) => link.textContent === 'Mara Linden')!;
        expect(fire(crumb, 'dragenter').defaultPrevented).toBe(true);
        fire(crumb, 'drop');
        expect(
            container.querySelector('[data-testid="bc-drop"] [role="status"]')!.textContent,
        ).toBe('invoice-114.pdf moved to Mara Linden');
    });

    it('renders its four sections and the family it takes its facts from', () => {
        const { container } = render(<BreadcrumbsView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('The full trail in a top bar');
        expect(text).toContain('Through a link door');
        expect(text).toContain('Dropping on a crumb');
        expect(text).toContain('Folded, cut, one level and narrow');
        expect(text).toContain("Above a record form's title");
        expect(text).toContain('Usage');
    });

    it('draws a trail in each frame and folds one by maxItems', async () => {
        const { container } = render(<BreadcrumbsView />);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        expect(
            container.querySelectorAll('nav[data-slot="breadcrumbs"]').length,
        ).toBeGreaterThanOrEqual(6);
        const folded = container.querySelector('[data-testid="bc-folded"]')!;
        expect(
            folded.querySelector('[data-slot="breadcrumbs-more"]')!.getAttribute('aria-label'),
        ).toBe('More levels: 2');
    });

    it('draws the door demo through the stand-in link component', () => {
        const { container } = render(<BreadcrumbsView />);
        const links = [...container.querySelectorAll('[data-testid="bc-door"] [data-bench-link]')];
        expect(links.map((link) => link.textContent)).toEqual(['Workshop', 'Parts shelf']);
        expect(links[0]!.getAttribute('href')?.endsWith('/breadcrumbs')).toBe(true);
    });
});
