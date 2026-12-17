import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMediaQuery } from './useMediaQuery';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

function Probe({ query }: { query: string | null }) {
    return <span data-testid="probe">{String(useMediaQuery(query))}</span>;
}

const shown = (container: HTMLElement) =>
    container.querySelector('[data-testid="probe"]')?.textContent;

/** A `matchMedia` whose lists can be flipped and which records who listens to which query. */
function stubMatchMedia(initial: boolean) {
    const state = { matches: initial };
    const listeners = new Map<string, Set<() => void>>();
    const matchMedia = vi.fn((media: string) => ({
        get matches() {
            return state.matches;
        },
        media,
        onchange: null,
        addEventListener: (_type: string, listener: () => void) => {
            if (!listeners.has(media)) listeners.set(media, new Set());
            listeners.get(media)!.add(listener);
        },
        removeEventListener: (_type: string, listener: () => void) => {
            listeners.get(media)?.delete(listener);
        },
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    const listening = (media: string) => listeners.get(media)?.size ?? 0;
    const flip = (matches: boolean) => {
        state.matches = matches;
        for (const set of listeners.values()) for (const listener of [...set]) listener();
    };
    return { matchMedia, listening, flip };
}

describe('useMediaQuery', () => {
    it('is false where matchMedia does not exist', () => {
        expect(typeof window.matchMedia).not.toBe('function');
        const { container } = render(<Probe query="(max-width: 639px)" />);
        expect(shown(container)).toBe('false');
    });

    it('follows what a stubbed matchMedia answers', () => {
        const media = stubMatchMedia(true);
        const { container } = render(<Probe query="(max-width: 639px)" />);
        expect(shown(container)).toBe('true');
        expect(media.matchMedia).toHaveBeenCalledWith('(max-width: 639px)');
    });

    it('flips when the list reports a change', () => {
        const media = stubMatchMedia(false);
        const { container } = render(<Probe query="(max-width: 639px)" />);
        expect(shown(container)).toBe('false');

        act(() => media.flip(true));
        expect(shown(container)).toBe('true');

        act(() => media.flip(false));
        expect(shown(container)).toBe('false');
    });

    it('asks nothing for a null query, and answers the fallback', () => {
        const media = stubMatchMedia(true);
        const { container } = render(<Probe query={null} />);
        expect(shown(container)).toBe('false');
        expect(media.matchMedia).not.toHaveBeenCalled();
    });

    it('removes its listener when the component unmounts', () => {
        const media = stubMatchMedia(false);
        const { unmount } = render(<Probe query="(max-width: 639px)" />);
        expect(media.listening('(max-width: 639px)')).toBe(1);

        unmount();
        expect(media.listening('(max-width: 639px)')).toBe(0);
    });

    it('subscribes again, and only once, when it is asked another query', () => {
        const media = stubMatchMedia(false);
        const { rerender } = render(<Probe query="(max-width: 639px)" />);
        rerender(<Probe query="(min-width: 1024px)" />);

        expect(media.listening('(max-width: 639px)')).toBe(0);
        expect(media.listening('(min-width: 1024px)')).toBe(1);
    });
});
