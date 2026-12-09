import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { Skeleton } from './Skeleton';
import { SkeletonGroup } from './SkeletonGroup';

beforeEach(() => {
    vi.useFakeTimers();
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const root = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-slot="skeleton"]')!;
const lines = (container: HTMLElement) => [
    ...container.querySelectorAll<HTMLElement>('[data-slot="skeleton-line"]'),
];
const tick = () =>
    act(async () => {
        vi.runAllTimers();
    });

describe('Skeleton', () => {
    it('hides every skeleton from assistive technology', () => {
        for (const shape of ['line', 'block', 'circle'] as const) {
            const { container } = render(<Skeleton shape={shape} aria-hidden={false} />);
            expect(root(container).getAttribute('aria-hidden')).toBe('true');
            expect(root(container).getAttribute('data-shape')).toBe(shape);
            cleanup();
        }
        expect(root(render(<Skeleton />).container).getAttribute('data-shape')).toBe('line');
    });

    it('draws a line per line, the last shorter', () => {
        const one = render(<Skeleton />).container;
        expect(lines(one)).toHaveLength(1);
        expect(lines(one)[0]!.getAttribute('style')).toBeNull();
        cleanup();

        const three = render(<Skeleton lines={3} />).container;
        const drawn = lines(three);
        expect(drawn).toHaveLength(3);
        expect(drawn[0]!.getAttribute('style')).toBeNull();
        expect(drawn[1]!.getAttribute('style')).toBeNull();
        expect(drawn[2]!.getAttribute('style')).toContain('width: 60%');
        expect([...root(three).classList]).toContain('block');
    });

    it('keeps a line one line box tall', () => {
        const { container } = render(<Skeleton />);
        const line = lines(container)[0]!;
        expect([...line.classList]).toEqual(
            expect.arrayContaining(['flex', 'h-[1lh]', 'items-center']),
        );
        expect([...line.querySelector('span')!.classList]).toEqual(
            expect.arrayContaining(['block', 'h-2.5', 'w-full', 'rounded-[5px]', 'bg-muted']),
        );
    });

    it('draws the block and the circle', () => {
        const block = render(<Skeleton shape="block" />).container;
        expect([...root(block).classList]).toEqual(
            expect.arrayContaining(['block', 'h-16', 'rounded-lg', 'bg-muted']),
        );
        expect(lines(block)).toHaveLength(0);
        cleanup();
        const circle = render(<Skeleton shape="circle" />).container;
        expect([...root(circle).classList]).toEqual(
            expect.arrayContaining(['block', 'size-8', 'rounded-full', 'bg-muted']),
        );
        cleanup();
        const sized = render(<Skeleton shape="block" className="h-24" />).container;
        expect([...root(sized).classList]).toContain('h-24');
        expect([...root(sized).classList]).not.toContain('h-16');
    });

    it('takes a width', () => {
        for (const shape of ['line', 'block', 'circle'] as const) {
            const { container } = render(<Skeleton shape={shape} width="70%" />);
            expect(root(container).getAttribute('style')).toContain('width: 70%');
            cleanup();
        }
        expect(root(render(<Skeleton />).container).getAttribute('style')).toBeNull();
    });

    it('pulses only when motion is allowed', () => {
        let seen = 0;
        for (const el of [
            <Skeleton key="a" lines={2} />,
            <Skeleton key="b" shape="block" />,
            <Skeleton key="c" shape="circle" />,
        ]) {
            const { container } = render(el);
            for (const node of [root(container), ...root(container).querySelectorAll('*')]) {
                for (const token of node.classList) {
                    if (token.includes('animate-pulse')) {
                        seen += 1;
                        expect(token).toBe('motion-safe:animate-pulse');
                    }
                }
            }
            cleanup();
        }
        expect(seen).toBe(2 + 1 + 1);
    });
});

describe('SkeletonGroup', () => {
    it('announces once, politely', async () => {
        const { container } = render(
            <SkeletonGroup>
                <Skeleton lines={2} />
                <Skeleton />
                <Skeleton />
            </SkeletonGroup>,
        );
        const group = container.querySelector('[data-slot="skeleton-group"]')!;
        expect(group.getAttribute('aria-busy')).toBe('true');
        const statuses = container.querySelectorAll('[role="status"]');
        expect(statuses).toHaveLength(1);
        const status = statuses[0]!;
        expect(status.getAttribute('data-slot')).toBe('skeleton-group-status');
        expect([...status.classList]).toContain('sr-only');
        // the region exists empty first
        expect(status.textContent).toBe('');
        await tick();
        expect(status.textContent).toBe('Loading…');
        expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(3);
    });

    it('names the announcement from the label contract', async () => {
        const { container } = render(
            <UiLabelsProvider labels={{ skeletonLoading: 'Wird geladen…' }}>
                <SkeletonGroup className="a" />
                <SkeletonGroup className="b" label="Loading jobs" />
            </UiLabelsProvider>,
        );
        await tick();
        expect(container.querySelector('.a [role="status"]')!.textContent).toBe('Wird geladen…');
        expect(container.querySelector('.b [role="status"]')!.textContent).toBe('Loading jobs');
    });

    it('takes no classes of its own', () => {
        const { container } = render(<SkeletonGroup className="grid gap-2" />);
        expect(container.querySelector('[data-slot="skeleton-group"]')!.className).toBe(
            'grid gap-2',
        );
    });

    it('stops its timer when it goes away before the tick', () => {
        const { unmount } = render(<SkeletonGroup />);
        unmount();
        expect(() => vi.runAllTimers()).not.toThrow();
    });
});
