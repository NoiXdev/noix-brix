import { act, cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useBreakpoint } from './useBreakpoint';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

function Probe({ target, initial }: { target: string; initial?: boolean }) {
    const value = useBreakpoint(target, initial === undefined ? undefined : { initial });
    return <span data-testid="probe">{String(value)}</span>;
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

describe('useBreakpoint', () => {
    it('reads the query on the first render', () => {
        const media = stubMatchMedia(true);
        const { container } = render(<Probe target="md" />);
        expect(media.matchMedia).toHaveBeenCalledWith('(min-width: 768px)');
        expect(shown(container)).toBe('true');
    });

    it('follows a change', () => {
        const media = stubMatchMedia(false);
        const { container } = render(<Probe target="md" />);
        expect(shown(container)).toBe('false');
        act(() => media.flip(true));
        expect(shown(container)).toBe('true');
    });

    it('stops listening on unmount', () => {
        const media = stubMatchMedia(false);
        const { unmount } = render(<Probe target="md" />);
        expect(media.listening('(min-width: 768px)')).toBe(1);
        unmount();
        expect(media.listening('(min-width: 768px)')).toBe(0);
    });

    it('answers false without matchMedia', () => {
        expect(typeof window.matchMedia).not.toBe('function');
        const { container } = render(<Probe target="md" />);
        expect(shown(container)).toBe('false');
    });

    it('answers initial without matchMedia', () => {
        const { container } = render(<Probe target="md" initial />);
        expect(shown(container)).toBe('true');
    });

    it('re-subscribes when the target changes', () => {
        const media = stubMatchMedia(false);
        const { rerender } = render(<Probe target="sm" />);
        expect(media.listening('(min-width: 640px)')).toBe(1);
        rerender(<Probe target="lg" />);
        expect(media.matchMedia).toHaveBeenCalledWith('(min-width: 1024px)');
        expect(media.listening('(min-width: 640px)')).toBe(0);
        expect(media.listening('(min-width: 1024px)')).toBe(1);
    });

    it('takes a media query of its own', () => {
        const media = stubMatchMedia(true);
        render(<Probe target="(orientation: portrait)" />);
        expect(media.matchMedia).toHaveBeenCalledWith('(orientation: portrait)');
    });

    it('throws on a misspelt name', () => {
        stubMatchMedia(true);
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(() => render(<Probe target="tablet" />)).toThrow(/sm, md, lg, xl, 2xl/);
        error.mockRestore();
    });

    // StrictMode mounts, unmounts and mounts again: exactly one listener may be left.
    it('keeps one listener under StrictMode', () => {
        const media = stubMatchMedia(false);
        const { container, unmount } = render(
            <StrictMode>
                <Probe target="md" />
            </StrictMode>,
        );
        expect(media.listening('(min-width: 768px)')).toBe(1);
        act(() => media.flip(true));
        expect(shown(container)).toBe('true');
        unmount();
        expect(media.listening('(min-width: 768px)')).toBe(0);
    });

    // A hydrating client renders the server's `initial` first, so the markup matches, and then
    // takes the real value.
    it('hydrates with initial, then takes the real value', async () => {
        const server = renderToString(<Probe target="md" initial={false} />);
        const media = stubMatchMedia(true);
        const host = document.createElement('div');
        host.innerHTML = server;
        document.body.append(host);
        expect(shown(host)).toBe('false');
        const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
        let root!: ReturnType<typeof hydrateRoot>;
        await act(async () => {
            root = hydrateRoot(host, <Probe target="md" initial={false} />);
        });
        expect(shown(host)).toBe('true');
        expect(media.listening('(min-width: 768px)')).toBe(1);
        expect(errors).not.toHaveBeenCalled();
        errors.mockRestore();
        act(() => root.unmount());
        host.remove();
    });
});
