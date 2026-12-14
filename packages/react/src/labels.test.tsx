import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider, useUiLabels } from './labels';

describe('ui labels in a component tree', () => {
    it('returns the defaults with no provider', () => {
        const { result } = renderHook(() => useUiLabels());
        expect(result.current).toEqual(DEFAULT_UI_LABELS);
    });

    it('overrides only the given keys, and an undefined key keeps its default', () => {
        const wrapper = ({ children }: { children: ReactNode }) => (
            <UiLabelsProvider labels={{ updateReload: 'Neu laden', dismiss: undefined }}>
                {children}
            </UiLabelsProvider>
        );
        const { result } = renderHook(() => useUiLabels(), { wrapper });

        expect(result.current.updateReload).toBe('Neu laden');
        expect(result.current.dismiss).toBe(DEFAULT_UI_LABELS.dismiss);
    });

    it('a nested provider merges against the defaults, not its parent', () => {
        const wrapper = ({ children }: { children: ReactNode }) => (
            <UiLabelsProvider labels={{ updateReload: 'Neu laden', dismiss: 'Schliessen' }}>
                <UiLabelsProvider labels={{ dismiss: 'Weg' }}>{children}</UiLabelsProvider>
            </UiLabelsProvider>
        );
        const { result } = renderHook(() => useUiLabels(), { wrapper });

        expect(result.current.dismiss).toBe('Weg');
        expect(result.current.updateReload).toBe(DEFAULT_UI_LABELS.updateReload);
    });

    it('keeps one context on globalThis under a registry symbol', async () => {
        const key = Symbol.for('noix.brix.ui-label-overrides.react');
        expect((globalThis as Record<symbol, unknown>)[key]).toBeDefined();

        // A second copy of the module, as a duplicated install would load it.
        vi.resetModules();
        const second = await import('./labels');
        expect(second.useUiLabels).not.toBe(useUiLabels);

        function Reader() {
            return <p>{second.useUiLabels().updateReload}</p>;
        }
        const { container } = render(
            <UiLabelsProvider labels={{ updateReload: 'Neu laden' }}>
                <Reader />
            </UiLabelsProvider>,
        );

        expect(container.textContent).toBe('Neu laden');
    });
});
