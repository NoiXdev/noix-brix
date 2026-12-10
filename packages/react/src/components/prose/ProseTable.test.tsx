import { act, cleanup, render } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { ProseTable } from './ProseTable';

installDomShims();

/** A `ResizeObserver` that records what it watches and reports when told to. */
class FakeResizeObserver {
    static all: FakeResizeObserver[] = [];
    readonly watched = new Set<Element>();
    constructor(private readonly callback: ResizeObserverCallback) {
        FakeResizeObserver.all.push(this);
    }
    observe(target: Element) {
        this.watched.add(target);
    }
    unobserve(target: Element) {
        this.watched.delete(target);
    }
    disconnect() {
        this.watched.clear();
    }
    report(target: Element) {
        this.callback([{ target } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
}

function report(target: Element): void {
    for (const observer of FakeResizeObserver.all) {
        if (observer.watched.has(target)) observer.report(target);
    }
}

/** jsdom lays nothing out: a block's widths are set by hand. */
function widths(element: Element, scroll: number, client: number): void {
    Object.defineProperty(element, 'scrollWidth', { configurable: true, value: scroll });
    Object.defineProperty(element, 'clientWidth', { configurable: true, value: client });
}

beforeEach(() => vi.stubGlobal('ResizeObserver', FakeResizeObserver));
afterEach(() => {
    cleanup();
    FakeResizeObserver.all = [];
    vi.unstubAllGlobals();
});

const table = (
    <table>
        <tbody>
            <tr>
                <td>700c</td>
            </tr>
        </tbody>
    </table>
);
const boxOf = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('[data-slot="prose-table"]')!;
/** A mutation observer reports after the current task's microtasks. */
const mutationsRead = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

describe('ProseTable', () => {
    it('is the scroll box around the table it is given, and moves nothing', () => {
        const { container } = render(<ProseTable>{table}</ProseTable>);
        const box = boxOf(container);
        expect(box.tagName).toBe('DIV');
        expect(box.firstElementChild?.tagName).toBe('TABLE');
        expect(box.hasAttribute('tabindex')).toBe(false);
        expect(box.hasAttribute('role')).toBe(false);
    });

    it('passes props and className to the box and takes a ref', () => {
        const ref = createRef<HTMLDivElement>();
        const { container } = render(
            <ProseTable ref={ref} id="tension" className="my-6">
                {table}
            </ProseTable>,
        );
        const box = boxOf(container);
        expect(box.id).toBe('tension');
        expect(box.className).toBe('my-6');
        expect(ref.current).toBe(box);
    });

    it('is a named stop while the table overflows, and none once it fits', () => {
        const { container } = render(<ProseTable>{table}</ProseTable>);
        const box = boxOf(container);
        widths(box, 900, 320);
        report(box.querySelector('table')!);
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('role')).toBe('region');
        expect(box.getAttribute('aria-label')).toBe('Table');
        widths(box, 320, 320);
        report(box);
        expect(box.hasAttribute('tabindex')).toBe(false);
        expect(box.hasAttribute('aria-label')).toBe(false);
    });

    it('takes its name from the label contract, and follows a change of it', () => {
        const view = render(
            <UiLabelsProvider labels={{ proseTable: 'Tabelle' }}>
                <ProseTable>{table}</ProseTable>
            </UiLabelsProvider>,
        );
        const box = boxOf(view.container);
        widths(box, 900, 320);
        report(box);
        expect(box.getAttribute('aria-label')).toBe('Tabelle');
        view.rerender(
            <UiLabelsProvider labels={{ proseTable: 'Übersicht' }}>
                <ProseTable>{table}</ProseTable>
            </UiLabelsProvider>,
        );
        expect(box.getAttribute('aria-label')).toBe('Übersicht');
    });

    it('keeps reading under StrictMode, and stops once unmounted', async () => {
        const view = render(
            <StrictMode>
                <ProseTable>{table}</ProseTable>
            </StrictMode>,
        );
        const box = boxOf(view.container);
        widths(box, 900, 320);
        // A caption the table gains later names the stop: the second mount's enhancement reads it.
        box.querySelector('table')!.createCaption().textContent = 'Spoke tension';
        await mutationsRead();
        expect(box.getAttribute('aria-label')).toBe('Spoke tension');
        const observers = FakeResizeObserver.all.filter((each) => each.watched.has(box));
        view.unmount();
        for (const observer of observers) expect(observer.watched.size).toBe(0);
    });
});
