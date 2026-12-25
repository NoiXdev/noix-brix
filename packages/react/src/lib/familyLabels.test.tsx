import { DEFAULT_UI_LABELS, type UiLabels } from '@noix-dev/brix-core';
import { cleanup, render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider, useUiLabels } from '../labels';
import { useFamilyLabels } from './familyLabels';
import { useLabelOverrides } from './labelOverrides';

afterEach(() => {
    cleanup();
});

const FAMILY = Object.freeze({ toastOpen: DEFAULT_UI_LABELS.toastOpen });

function Reader() {
    return <p>{useFamilyLabels(FAMILY).toastOpen}</p>;
}

function provided(labels: Partial<UiLabels>) {
    return function Provided({ children }: { children: ReactNode }) {
        return <UiLabelsProvider labels={labels}>{children}</UiLabelsProvider>;
    };
}

describe('useFamilyLabels', () => {
    it('reads the default with no provider', () => {
        const { container } = render(<Reader />);
        expect(container.textContent).toBe(DEFAULT_UI_LABELS.toastOpen);
    });

    it('reads an override through the provider', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ toastOpen: 'Show' }}>
                <Reader />
            </UiLabelsProvider>,
        );
        expect(container.textContent).toBe('Show');
    });

    it('shows the default again below a nested provider with other keys', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ toastOpen: 'Show' }}>
                <UiLabelsProvider labels={{ dismiss: 'Gone' }}>
                    <Reader />
                </UiLabelsProvider>
            </UiLabelsProvider>,
        );
        expect(container.textContent).toBe(DEFAULT_UI_LABELS.toastOpen);
    });

    it('follows a provider re-rendered with other labels', () => {
        const { container, rerender } = render(
            <UiLabelsProvider labels={{ toastOpen: 'Show' }}>
                <Reader />
            </UiLabelsProvider>,
        );
        expect(container.textContent).toBe('Show');

        rerender(
            <UiLabelsProvider labels={{ toastOpen: 'View' }}>
                <Reader />
            </UiLabelsProvider>,
        );
        expect(container.textContent).toBe('View');

        rerender(
            <UiLabelsProvider labels={{}}>
                <Reader />
            </UiLabelsProvider>,
        );
        expect(container.textContent).toBe(DEFAULT_UI_LABELS.toastOpen);
    });

    it('keeps the default for an override given as undefined', () => {
        const { result } = renderHook(() => useFamilyLabels(FAMILY), {
            wrapper: provided({ toastOpen: undefined }),
        });
        expect(result.current).toEqual({ toastOpen: DEFAULT_UI_LABELS.toastOpen });
    });

    it('returns exactly the keys of the family, and the same object across renders', () => {
        const { result, rerender } = renderHook(() => useFamilyLabels(FAMILY), {
            wrapper: provided({ toastOpen: 'Show', dismiss: 'Gone' }),
        });
        const first = result.current;
        expect(first).toEqual({ toastOpen: 'Show' });

        rerender();
        expect(result.current).toBe(first);
    });

    it('leaves useUiLabels() the whole table under the same provider, the override applied', () => {
        const { result } = renderHook(() => useUiLabels(), {
            wrapper: provided({ toastOpen: 'Show' }),
        });
        expect(Object.keys(result.current)).toHaveLength(Object.keys(DEFAULT_UI_LABELS).length);
        expect(result.current).toEqual({ ...DEFAULT_UI_LABELS, toastOpen: 'Show' });
    });
});

describe('useLabelOverrides', () => {
    it('is an empty object with no provider', () => {
        const { result } = renderHook(() => useLabelOverrides());
        expect(result.current).toEqual({});
    });

    it('carries the cleaned overrides, not a merged table', () => {
        const { result } = renderHook(() => useLabelOverrides(), {
            wrapper: provided({ toastOpen: 'Show', dismiss: undefined }),
        });
        expect(result.current).toEqual({ toastOpen: 'Show' });
    });

    it('keeps one context on globalThis under its registry symbol', () => {
        const key = Symbol.for('noix.brix.ui-label-overrides.react');
        expect((globalThis as Record<symbol, unknown>)[key]).toBeDefined();
    });
});

describe('useUiLabels, merged once per provider value', () => {
    function collect() {
        const seen: UiLabels[] = [];
        function Probe() {
            const labels = useUiLabels();
            seen.push(labels);

            return <p>{labels.toastOpen}</p>;
        }

        return { seen, Probe };
    }

    it('hands two callers under one provider the identical object', () => {
        const { seen, Probe } = collect();
        render(
            <UiLabelsProvider labels={{ toastOpen: 'Show' }}>
                <Probe />
                <Probe />
            </UiLabelsProvider>,
        );
        expect(seen).toHaveLength(2);
        expect(seen[0]).toBe(seen[1]);
    });

    it('hands callers with no provider one shared object', () => {
        const { seen, Probe } = collect();
        render(
            <>
                <Probe />
                <Probe />
            </>,
        );
        expect(seen[0]).toBe(seen[1]);
        expect(seen[0]).toEqual(DEFAULT_UI_LABELS);
    });

    it('gives a new object when the provider value changes', () => {
        const { seen, Probe } = collect();
        const { rerender, container } = render(
            <UiLabelsProvider labels={{ toastOpen: 'Show' }}>
                <Probe />
                <Probe />
            </UiLabelsProvider>,
        );
        const before = seen[0];
        rerender(
            <UiLabelsProvider labels={{ toastOpen: 'View' }}>
                <Probe />
                <Probe />
            </UiLabelsProvider>,
        );
        expect(container.textContent).toBe('ViewView');
        const after = seen.slice(-2);
        expect(after[0]).not.toBe(before);
        expect(after[0]).toBe(after[1]);
    });
});
