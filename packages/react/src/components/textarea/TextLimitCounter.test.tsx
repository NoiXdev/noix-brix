import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { UiLanguageProvider } from '../../language';
import { TextLimitCounter, type TextLimitCounterProps } from './TextLimitCounter';

afterEach(cleanup);

const counter = (props: TextLimitCounterProps) => render(<TextLimitCounter {...props} />);

const root = (container: HTMLElement) =>
    container.querySelector('[data-testid="text-limit-counter"]') as HTMLElement;
const visible = (container: HTMLElement) =>
    container.querySelector('[data-testid="text-limit-message"]') as HTMLElement;
const announced = (container: HTMLElement) =>
    container.querySelector('[aria-live="polite"]') as HTMLElement;

describe('TextLimitCounter', () => {
    it('shows only the grouped count below the limit', () => {
        // The locale is named so the expected string does not depend on the machine: with none
        // the component groups in the runtime's own locale, which is its own case below.
        const { container } = counter({ count: 1240, limit: 2000, locale: 'en-US' });
        expect(root(container).getAttribute('data-state')).toBe('ok');
        expect(root(container).textContent).toBe('1,240 / 2,000');
        expect(visible(container).textContent).toBe('');
        expect(announced(container).textContent).toBe('');
    });

    it('says the limit is reached at the limit, in English by default', () => {
        const { container } = counter({ count: 2000, limit: 2000 });
        expect(root(container).getAttribute('data-state')).toBe('reached');
        expect(visible(container).textContent).toBe('Limit reached.');
        expect(root(container).textContent).toContain('2,000 / 2,000');
    });

    it('states the excess over the limit', () => {
        const { container } = counter({ count: 2240, limit: 2000 });
        expect(root(container).getAttribute('data-state')).toBe('over');
        expect(visible(container).textContent).toBe(
            'Over the limit by 240. It cannot be saved like this.',
        );
        expect(root(container).textContent).toContain('2,240 / 2,000');
    });

    it('shows a word for every state even when the consumer fills no labels', () => {
        const { container } = counter({ count: 240, limit: 240 });
        expect(container.textContent).not.toBe('');
        expect(container.textContent).toMatch(/\d+ \/ \d+/);
        expect(visible(container).textContent).not.toBe('');
        cleanup();
        const over = counter({ count: 250, limit: 240 });
        expect(visible(over.container).textContent).not.toBe('');
        expect(visible(over.container).textContent).not.toContain('{');
    });

    it('takes its wording from the label contract', () => {
        const { container } = render(
            <UiLabelsProvider
                labels={{
                    textLimitReached: 'Grenze erreicht.',
                    textLimitOver: '{excess} Zeichen zu viel.',
                }}
            >
                <TextLimitCounter count={12} limit={10} />
            </UiLabelsProvider>,
        );
        expect(visible(container).textContent).toBe('2 Zeichen zu viel.');
    });

    it('renders nothing without a limit', () => {
        const { container } = counter({ count: 10, limit: null });
        expect(container.querySelector('[data-testid="text-limit-counter"]')).toBeNull();
    });

    it('lets a prop override the label, and a locale the grouping', () => {
        const { container } = counter({
            count: 12_345,
            limit: 12_000,
            locale: 'de-DE',
            overText: (n) => `${n} characters too many.`,
        });
        expect(visible(container).textContent).toBe('345 characters too many.');
        expect(root(container).textContent).toContain('12.345 / 12.000');

        cleanup();
        const reached = counter({ count: 5, limit: 5, reachedText: 'Stop here.' });
        expect(visible(reached.container).textContent).toBe('Stop here.');
    });

    /**
     * No `locale` means the runtime's own, not `'en-US'`: this is the family that exists to
     * prove the label contract works, and a consumer who supplies the German catalogue should
     * not get German words beside American digit grouping.
     *
     * Comparing against `new Intl.NumberFormat()` would prove nothing. On a machine, or a CI,
     * running under `en_US` or `C`, the runtime default IS `'en-US'`, so reinstating the
     * default would leave such a case green. The constructor is spied on instead: the argument
     * it receives has to be `undefined`, and the stub answers with a formatter the runtime
     * default is not, so the rendered grouping can only come from what the component asked for.
     */
    it('asks Intl for the runtime locale when none is named, rather than en-US', () => {
        const real = Intl.NumberFormat;
        const asked: unknown[] = [];
        const spy = vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (
            ...args: unknown[]
        ) {
            asked.push(args[0]);
            return new real('de-DE');
        } as unknown as typeof Intl.NumberFormat);

        try {
            const { container } = counter({ count: 12_345, limit: 12_000 });
            expect(asked.length).toBeGreaterThan(0);
            expect(asked.every((locale) => locale === undefined)).toBe(true);
            expect(root(container).textContent).toContain('12.345 / 12.000');
        } finally {
            spy.mockRestore();
        }
    });

    it('groups in the runtime’s own locale when the tag is malformed', () => {
        const runtime = new Intl.NumberFormat();
        const expected = `${runtime.format(12_345)} / ${runtime.format(12_000)}`;
        for (const locale of ['en_US', '']) {
            const { container, unmount } = counter({ count: 12_345, limit: 12_000, locale });
            expect(root(container).textContent).toContain(expected);
            unmount();
        }
        const { container } = render(
            <UiLanguageProvider language="en_US">
                <TextLimitCounter count={12_345} limit={12_000} />
            </UiLanguageProvider>,
        );
        expect(root(container).textContent).toContain(expected);
    });

    it('keeps the count on one line', () => {
        const { container } = counter({ count: 20003, limit: 20000, locale: 'en-US' });
        const count = Array.from(container.querySelectorAll('span')).find(
            (span) => span.textContent === '20,003 / 20,000',
        );
        expect(Array.from(count?.classList ?? [])).toEqual(
            expect.arrayContaining(['shrink-0', 'whitespace-nowrap']),
        );
    });

    it('carries the id it is given on its root', () => {
        const { container } = counter({ count: 1, limit: 5, id: 'notes-counter' });
        expect(root(container).id).toBe('notes-counter');
    });

    describe('root attributes', () => {
        it('lands className on the root and lets it win a conflict', () => {
            const { container } = counter({ count: 1, limit: 10, className: 'gap-4 mt-3' });
            const classes = root(container).classList;
            expect(classes.contains('flex')).toBe(true);
            expect(classes.contains('gap-4')).toBe(true);
            expect(classes.contains('mt-3')).toBe(true);
            expect(classes.contains('gap-2')).toBe(false);
            expect(classes.contains('mt-1')).toBe(false);
        });

        it('lands a data attribute on the root', () => {
            const { container } = render(
                <TextLimitCounter count={1} limit={10} data-extra="yes" />,
            );
            expect(root(container).getAttribute('data-extra')).toBe('yes');
        });

        it('does not let a consumer overwrite data-testid or data-state', () => {
            const { container } = render(
                <TextLimitCounter count={1} limit={10} data-testid="other" data-state="over" />,
            );
            expect(root(container).getAttribute('data-state')).toBe('ok');
        });
    });

    describe('colour roles', () => {
        it('inks the reached state in the warning-on-wash role and nothing fixed', () => {
            const { container } = counter({ count: 5, limit: 5 });
            const html = root(container).outerHTML;
            expect(html).toContain('text-warning-on-wash');
            expect(html).not.toMatch(/yellow|red-\d|dark:/);
        });

        it('inks the over state in the destructive-on-wash role and nothing fixed', () => {
            const { container } = counter({ count: 6, limit: 5 });
            const html = root(container).outerHTML;
            expect(html).toContain('text-destructive-on-wash');
            expect(html).not.toMatch(/yellow|red-\d|dark:/);
        });

        it('keeps the resting count at the muted ink, never the muted wash', () => {
            const { container } = counter({ count: 1, limit: 5 });
            const classes = Array.from(root(container).classList);
            expect(classes).toContain('text-muted-foreground');
            expect(classes).not.toContain('text-muted');
        });
    });

    describe('the live region', () => {
        beforeEach(() => vi.useFakeTimers());
        afterEach(() => vi.useRealTimers());

        const setup = (count: number, limit = 5) => {
            const view = render(<TextLimitCounter count={count} limit={limit} />);
            return {
                container: view.container,
                set: (next: number) =>
                    view.rerender(<TextLimitCounter count={next} limit={limit} />),
            };
        };

        it('is empty when the field is already at its limit as it mounts', () => {
            const { container } = setup(5);
            expect(announced(container).textContent).toBe('');
            expect(visible(container).textContent).toBe('Limit reached.');
        });

        it('keeps the count out of the live region', () => {
            const { container, set } = setup(1);
            set(5);
            expect(announced(container).textContent).toBe('Limit reached.');
            set(9);
            expect(announced(container).textContent).not.toContain('9');
        });

        it('speaks once when the limit is reached, not at every keystroke below it', () => {
            const { container, set } = setup(1);
            for (const count of [2, 3, 4]) {
                set(count);
                expect(announced(container).textContent).toBe('');
            }
            set(5);
            expect(announced(container).textContent).toBe('Limit reached.');
        });

        it('speaks the excess once on crossing, and stays quiet while it grows', () => {
            const { container, set } = setup(5);
            set(6);
            expect(announced(container).textContent).toBe(
                'Over the limit by 1. It cannot be saved like this.',
            );
            act(() => {
                vi.advanceTimersByTime(5000);
            });
            set(7);
            expect(announced(container).textContent).toBe('');
            set(40);
            expect(announced(container).textContent).toBe('');
            // The visible message follows the count; only the live region stays quiet.
            expect(visible(container).textContent).toContain('by 35');
        });

        it('clears the announcement after a while so it is not stale when browsed', () => {
            const { container, set } = setup(4);
            set(5);
            expect(announced(container).textContent).toBe('Limit reached.');
            act(() => {
                vi.advanceTimersByTime(5000);
            });
            expect(announced(container).textContent).toBe('');
        });

        it('speaks again on a second crossing and goes quiet on falling below', () => {
            const { container, set } = setup(4);
            set(5);
            set(3);
            expect(announced(container).textContent).toBe('');
            set(5);
            expect(announced(container).textContent).toBe('Limit reached.');
        });
    });
});
