import { render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLanguageProvider, useUiLanguage } from './language';

afterEach(() => {
    document.documentElement.lang = '';
});

describe('the provided language', () => {
    it('is undefined where nothing provides one', () => {
        const { result } = renderHook(() => useUiLanguage());
        expect(result.current).toBeUndefined();
    });

    it('is undefined without a provider even under `<html lang>`', () => {
        document.documentElement.lang = 'fr';
        const { result } = renderHook(() => useUiLanguage());
        expect(result.current).toBeUndefined();
    });

    it('is the provider’s below it', () => {
        const wrapper = ({ children }: { children: ReactNode }) => (
            <UiLanguageProvider language="de-CH">{children}</UiLanguageProvider>
        );
        const { result } = renderHook(() => useUiLanguage(), { wrapper });
        expect(result.current).toBe('de-CH');
    });

    it('a nested provider wins over an outer one', () => {
        function Probe() {
            return <p data-probe="">{useUiLanguage()}</p>;
        }
        const { container } = render(
            <UiLanguageProvider language="de">
                <Probe />
                <UiLanguageProvider language="fr">
                    <Probe />
                </UiLanguageProvider>
            </UiLanguageProvider>,
        );
        const read = [...container.querySelectorAll('[data-probe]')].map((p) => p.textContent);
        expect(read).toEqual(['de', 'fr']);
    });

    it('follows a provider that re-renders with another language', () => {
        function Probe() {
            return <p>{useUiLanguage()}</p>;
        }
        const { container, rerender } = render(
            <UiLanguageProvider language="de">
                <Probe />
            </UiLanguageProvider>,
        );
        expect(container.textContent).toBe('de');
        rerender(
            <UiLanguageProvider language="en-GB">
                <Probe />
            </UiLanguageProvider>,
        );
        expect(container.textContent).toBe('en-GB');
    });

    it('keeps one context on globalThis under a registry symbol', async () => {
        const key = Symbol.for('noix.brix.ui-language.react');
        expect((globalThis as Record<symbol, unknown>)[key]).toBeDefined();

        // A second copy of the module, as a duplicated install would load it.
        vi.resetModules();
        const second = await import('./language');
        expect(second.useUiLanguage).not.toBe(useUiLanguage);

        function Reader() {
            return <p>{second.useUiLanguage()}</p>;
        }
        const { container } = render(
            <UiLanguageProvider language="de-CH">
                <Reader />
            </UiLanguageProvider>,
        );

        expect(container.textContent).toBe('de-CH');
    });
});
