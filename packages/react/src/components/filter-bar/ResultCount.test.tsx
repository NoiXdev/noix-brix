import { act, cleanup, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { ResultCount } from './ResultCount';

afterEach(cleanup);

const status = (root: ParentNode) =>
    root.querySelector('[data-slot="result-count"]') as HTMLElement;

describe('ResultCount', () => {
    it('draws the sentence as a status, the shown number in the body ink', () => {
        const { container } = render(<ResultCount shown={12} total={137} noun="jobs" />);
        const region = status(container);
        expect(region.getAttribute('role')).toBe('status');
        expect(region.textContent).toBe('12 of 137 jobs');
        for (const cls of ['text-muted-foreground', 'ms-auto', 'text-[12.5px]', 'tabular-nums'])
            expect(region.classList.contains(cls)).toBe(true);
        const shown = region.querySelector('[data-slot="result-count-shown"]')!;
        expect(shown.textContent).toBe('12');
        expect(shown.className).toBe('text-foreground font-semibold');
    });

    it('starts empty in its first render', () => {
        const html = renderToString(<ResultCount shown={12} total={137} noun="jobs" />);
        expect(html).toContain('role="status"');
        expect(html).not.toContain('137');
    });

    it('drops the noun when there is none', () => {
        const { container } = render(<ResultCount shown={3} total={9} />);
        expect(status(container).textContent).toBe('3 of 9');
    });

    it('takes a label in place of the sentence', () => {
        const { container } = render(<ResultCount shown={1} total={137} label="One job matches" />);
        expect(status(container).textContent).toBe('One job matches');
        expect(container.querySelector('[data-slot="result-count-shown"]')).toBeNull();
    });

    it('takes its wording from the label contract', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ resultCount: '{shown} von {total} {noun}' }}>
                <ResultCount shown={12} total={137} noun="Aufträgen" />
            </UiLabelsProvider>,
        );
        expect(status(container).textContent).toBe('12 von 137 Aufträgen');
    });

    it('announces only a changed count', async () => {
        const page = (shown: number, tick: number) => (
            <div data-tick={tick}>
                <ResultCount shown={shown} total={137} noun="jobs" />
            </div>
        );
        const { container, rerender } = render(page(12, 0));
        const region = status(container);
        let changes = 0;
        const observer = new MutationObserver((records) => (changes += records.length));
        observer.observe(region, { childList: true, characterData: true, subtree: true });

        rerender(page(12, 1));
        rerender(page(12, 2));
        await act(async () => {});
        expect(changes).toBe(0);

        rerender(page(11, 3));
        await act(async () => {});
        expect(changes).toBe(1);
        expect(region.textContent).toBe('11 of 137 jobs');
        observer.disconnect();
    });
});
