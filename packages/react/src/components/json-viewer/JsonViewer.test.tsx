import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Component } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { JsonViewer } from './JsonViewer';

installDomShims();

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const payload = {
    job: 1042,
    status: 'ready',
    customer: { name: 'Mara Linden', phone: '0170 555 0142' },
    parts: ['Chain, 11-speed', 'Brake pads, front', 'Bar tape'],
    paid: false,
};

type Props = Partial<ComponentProps<typeof JsonViewer>>;

function view(props: Props = {}) {
    const all = { value: payload, label: 'Job payload, JSON', ...props };
    const result = render(<JsonViewer {...all} />);
    return {
        ...result,
        root: result.container.firstElementChild as HTMLElement,
        rerender: (next: Props) => result.rerender(<JsonViewer {...all} {...next} />),
    };
}

const q = (root: ParentNode, selector: string) => root.querySelector<HTMLElement>(selector);
const line = (root: ParentNode, path: string) =>
    q(root, `[data-slot="json-viewer-line"][data-path="${path}"]`)!;
const fold = (root: ParentNode, path: string) =>
    q(line(root, path), '[data-slot="json-viewer-fold"]')!;
const names = () => document.body.textContent ?? '';

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() {
        return { failed: true };
    }
    render() {
        return this.state.failed ? <p>Could not draw the pins</p> : this.props.children;
    }
}

describe('JsonViewer', () => {
    it('draws exactly the markup it drew before the toolbar, with all three switches off', () => {
        const { container } = view({
            value: { job: 1042, customer: { name: 'Mara Linden', phone: '0170 555 0142' } },
            maskedPaths: ['customer.phone'],
            initiallyCollapsed: ['customer'],
        });
        expect(container.innerHTML).toMatchInlineSnapshot(
            `"<div data-slot="json-viewer" class="relative min-w-0 rounded-[10px] bg-(--code-surface) font-mono text-[12.5px] leading-5 text-(--code-foreground)" style="--json-gutter: 3ch;"><div data-slot="json-viewer-region" role="region" tabindex="0" aria-label="Job payload, JSON" class="relative overflow-auto rounded-[10px] py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><div class="w-max min-w-full"><div data-slot="json-viewer-line" data-path="" class="group grid min-w-max grid-cols-[var(--json-gutter,4.2ch)_20px_minmax(0,1fr)_auto] pe-2 whitespace-pre"><span data-slot="json-viewer-gutter" aria-hidden="true" class="pe-2 text-end tabular-nums text-(color:--code-foreground)/55 select-none">1</span><span><button type="button" data-slot="json-viewer-fold" aria-expanded="true" aria-label="Collapse the document" class="grid size-5 place-items-center rounded-[5px] text-(color:--code-foreground)/55 hover:text-(--code-foreground) outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(color:--code-foreground)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-[13px] motion-safe:transition-transform"><path d="m6 9 6 6 6-6"></path></svg></button></span><span>{</span></div><div data-slot="json-viewer-line" data-path="job" class="group grid min-w-max grid-cols-[var(--json-gutter,4.2ch)_20px_minmax(0,1fr)_auto] pe-2 whitespace-pre"><span data-slot="json-viewer-gutter" aria-hidden="true" class="pe-2 text-end tabular-nums text-(color:--code-foreground)/55 select-none">2</span><span></span><span>  <span class="text-(--syntax-keyword)">"job"</span>: <span class="text-(--syntax-number)">1042</span>,</span><span data-slot="json-viewer-actions" class="ms-4 inline-flex gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100"><button data-slot="copy-button" data-variant="ghost" data-size="icon-xs" type="button" class="aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 aria-expanded:bg-muted aria-expanded:text-foreground size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&amp;_svg:not([class*=size-])]:size-3 text-(--code-foreground) hover:text-(--code-foreground) hover:bg-(color:--code-foreground)/14 dark:hover:bg-(color:--code-foreground)/14 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-(--code-surface) focus-visible:ring-inset focus-visible:ring-offset-0" aria-labelledby="_r_0_" data-state="closed"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg></button><span hidden="" id="_r_0_" data-slot="tooltip-name">Copy value of job</span><span role="status" data-slot="copy-status" class="sr-only"></span><button data-slot="copy-button" data-variant="ghost" data-size="icon-xs" type="button" class="aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 aria-expanded:bg-muted aria-expanded:text-foreground size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&amp;_svg:not([class*=size-])]:size-3 text-(--code-foreground) hover:text-(--code-foreground) hover:bg-(color:--code-foreground)/14 dark:hover:bg-(color:--code-foreground)/14 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-(--code-surface) focus-visible:ring-inset focus-visible:ring-offset-0" aria-labelledby="_r_2_" data-state="closed"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg></button><span hidden="" id="_r_2_" data-slot="tooltip-name">Copy path job</span><span role="status" data-slot="copy-status" class="sr-only"></span></span></div><div data-slot="json-viewer-line" data-path="customer" class="group grid min-w-max grid-cols-[var(--json-gutter,4.2ch)_20px_minmax(0,1fr)_auto] pe-2 whitespace-pre"><span data-slot="json-viewer-gutter" aria-hidden="true" class="pe-2 text-end tabular-nums text-(color:--code-foreground)/55 select-none">3</span><span><button type="button" data-slot="json-viewer-fold" aria-expanded="false" aria-label="Expand customer" class="grid size-5 place-items-center rounded-[5px] text-(color:--code-foreground)/55 hover:text-(--code-foreground) outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(color:--code-foreground)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-[13px] motion-safe:transition-transform -rotate-90"><path d="m6 9 6 6 6-6"></path></svg></button></span><span>  <span class="text-(--syntax-keyword)">"customer"</span>: {…} <span data-slot="json-viewer-count" class="text-(--syntax-comment) italic">keys: 2</span></span><span data-slot="json-viewer-actions" class="ms-4 inline-flex gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100"><button data-slot="copy-button" data-variant="ghost" data-size="icon-xs" type="button" class="aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 aria-expanded:bg-muted aria-expanded:text-foreground size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&amp;_svg:not([class*=size-])]:size-3 text-(--code-foreground) hover:text-(--code-foreground) hover:bg-(color:--code-foreground)/14 dark:hover:bg-(color:--code-foreground)/14 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-(--code-surface) focus-visible:ring-inset focus-visible:ring-offset-0" aria-labelledby="_r_4_" data-state="closed"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg></button><span hidden="" id="_r_4_" data-slot="tooltip-name">Copy path customer</span><span role="status" data-slot="copy-status" class="sr-only"></span></span></div><div data-slot="json-viewer-line" data-path="" class="group grid min-w-max grid-cols-[var(--json-gutter,4.2ch)_20px_minmax(0,1fr)_auto] pe-2 whitespace-pre"><span data-slot="json-viewer-gutter" aria-hidden="true" class="pe-2 text-end tabular-nums text-(color:--code-foreground)/55 select-none">4</span><span></span><span>}</span></div></div></div></div>"`,
        );
    });

    it('draws the document on the code surface', () => {
        const { root } = view();
        expect(root.className).toContain('bg-(--code-surface)');
        expect(q(line(root, 'job'), '.text-\\(--syntax-keyword\\)')!.textContent).toBe('"job"');
        expect(q(line(root, 'job'), '.text-\\(--syntax-number\\)')!.textContent).toBe('1042');
        expect(q(line(root, 'status'), '.text-\\(--syntax-string\\)')!.textContent).toBe('"ready"');
        expect(q(line(root, 'paid'), '.text-\\(--syntax-number\\)')!.textContent).toBe('false');
    });

    // The copy buttons' hidden status lines are absolutely positioned. Fails if: the region that clips
    // them is not their containing block, and they widen the page past the viewer's edge.
    it('holds the hidden status lines inside its scrolling region', () => {
        const region = q(view().root, '[data-slot="json-viewer-region"]')!;
        expect(region.querySelectorAll('.sr-only').length).toBeGreaterThan(0);
        expect([...region.classList]).toEqual(
            expect.arrayContaining(['relative', 'overflow-auto']),
        );
    });

    it('is one named region with line numbers', () => {
        const { root } = view();
        const region = q(root, '[data-slot="json-viewer-region"]')!;
        expect(region.getAttribute('role')).toBe('region');
        expect(region.getAttribute('aria-label')).toBe('Job payload, JSON');
        expect(region.getAttribute('tabindex')).toBe('0');
        const gutters = [...root.querySelectorAll('[data-slot="json-viewer-gutter"]')];
        expect(gutters[0]!.textContent).toBe('1');
        expect(gutters.every((gutter) => gutter.getAttribute('aria-hidden') === 'true')).toBe(true);
    });

    it('folds and unfolds', () => {
        const { root } = view();
        expect(fold(root, 'customer').getAttribute('aria-label')).toBe('Collapse customer');
        expect(fold(root, 'customer').getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(fold(root, 'customer'));
        expect(fold(root, 'customer').getAttribute('aria-label')).toBe('Expand customer');
        expect(fold(root, 'customer').getAttribute('aria-expanded')).toBe('false');
        expect(q(root, '[data-path="customer.name"]')).toBeNull();
        fireEvent.click(fold(root, 'customer'));
        expect(q(root, '[data-path="customer.name"]')).not.toBeNull();
        expect(fold(root, '').getAttribute('aria-label')).toBe('Collapse the document');
    });

    it('starts folded by path and by depth', () => {
        const byPath = view({ initiallyCollapsed: ['parts'] }).root;
        expect(q(byPath, '[data-path="parts.0"]')).toBeNull();
        expect(q(byPath, '[data-path="customer.name"]')).not.toBeNull();
        cleanup();
        const byDepth = view({ initiallyCollapsed: 1 }).root;
        expect(q(byDepth, '[data-path="parts.0"]')).toBeNull();
        expect(q(byDepth, '[data-path="customer.name"]')).toBeNull();
    });

    it('draws the count when folded', () => {
        const { root } = view({ initiallyCollapsed: ['parts', 'customer'] });
        expect(q(line(root, 'parts'), '[data-slot="json-viewer-count"]')!.textContent).toBe(
            'items: 3',
        );
        expect(q(line(root, 'customer'), '[data-slot="json-viewer-count"]')!.textContent).toBe(
            'keys: 2',
        );
        expect(line(root, 'parts').textContent).toContain('[…]');
    });

    it('never renders a masked value', () => {
        const { root } = view({ maskedPaths: ['customer.phone'] });
        expect(document.body.innerHTML).not.toContain('0170');
        for (const el of document.querySelectorAll('[aria-label]')) {
            expect(el.getAttribute('aria-label')).not.toContain('0170');
        }
        const masked = q(line(root, 'customer.phone'), '[data-slot="json-viewer-masked"]')!;
        expect(masked.textContent).toBe('hidden');
        expect(masked.querySelector('svg')).not.toBeNull();
        expect(masked.className).toContain('text-(--syntax-attribute)');
    });

    it('masks by a predicate and by a wildcard', () => {
        const isMasked = vi.fn((path: (string | number)[]) => path.at(-1) === 'name');
        const { root } = view({ isMasked, maskedPaths: ['parts.*'] });
        expect(document.body.innerHTML).not.toContain('Mara Linden');
        expect(document.body.innerHTML).not.toContain('Bar tape');
        expect(root.querySelectorAll('[data-slot="json-viewer-masked"]')).toHaveLength(4);
    });

    it('offers no copy value above a masked one', () => {
        view({ maskedPaths: ['customer.phone'] });
        expect(names()).not.toMatch(/Copy value of customer(?!\.)/);
        expect(names()).not.toContain('Copy the document');
        expect(names()).toMatch(/Copy path customer(?!\.)/);
        expect(names()).toContain('Copy path customer.phone');
        expect(names()).not.toContain('Copy value of customer.phone');
        expect(names()).toContain('Copy value of customer.name');
    });

    it("keeps a leaf line's copy buttons reachable: hidden by paint, never by visibility", () => {
        const { root } = view();
        const buttons = [
            ...line(root, 'customer.name').querySelectorAll('[data-slot="copy-button"]'),
        ];
        expect(buttons).toHaveLength(2);
        for (const button of buttons) {
            let node: Element | null = button;
            while (node) {
                expect(node.classList.contains('invisible')).toBe(false);
                expect(node.classList.contains('hidden')).toBe(false);
                node = node.parentElement;
            }
        }
        const actions = line(root, 'customer.name').querySelector(
            '[data-slot="json-viewer-actions"]',
        )!;
        for (const name of [
            'opacity-0',
            'group-hover:opacity-100',
            'group-focus-within:opacity-100',
            'pointer-coarse:opacity-100',
        ])
            expect(actions.classList.contains(name)).toBe(true);
    });

    it('applies the mask again at the copy, to a value changed in place', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        const value: { customer: Record<string, string> } = { customer: { name: 'Mara Linden' } };
        const { root } = view({ value, maskedPaths: ['customer.phone'] });
        value.customer.phone = '0170 555 0142';
        await act(async () => {
            fireEvent.click(line(root, 'customer').querySelector('[data-slot="copy-button"]')!);
        });
        expect(writeText).toHaveBeenCalledTimes(1);
        expect(String(writeText.mock.calls[0])).not.toContain('555');
        expect(String(writeText.mock.calls[0])).toContain('"phone": "hidden"');
    });

    it('masks an all-digit key named with a dot', () => {
        const { root } = view({
            value: { pins: { '1042': 'SECRET-PIN' } },
            maskedPaths: ['pins.1042'],
        });
        expect(names()).not.toContain('SECRET-PIN');
        const pin = root.querySelector(`[data-slot="json-viewer-line"][data-path='pins["1042"]']`)!;
        expect(pin.querySelector('[data-slot="json-viewer-masked"]')).not.toBeNull();
    });

    it.each(['pins. 1042', 'pins.1042 ', 'pins.1042]'])(
        'throws at render on the malformed path %j, so the value it names is never drawn',
        (path) => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            const value = { pins: { '1042': 'SECRET-PIN' } };
            expect(() => view({ value, maskedPaths: [path] })).toThrow(SyntaxError);
            expect(document.body.innerHTML).not.toContain('SECRET-PIN');
            cleanup();
            // Inside an error boundary only the fallback is drawn.
            render(
                <Boundary>
                    <p>Beside it</p>
                    <JsonViewer value={value} label="Pins" maskedPaths={[path]} />
                </Boundary>,
            );
            expect(document.body.textContent).toBe('Could not draw the pins');
            expect(document.body.innerHTML).not.toContain('SECRET-PIN');
        },
    );
    it('draws a deep nesting to a depth and says the rest is too deep', () => {
        const deep = JSON.parse('['.repeat(12_000) + ']'.repeat(12_000)) as unknown;
        const { root } = view({ value: deep });
        expect(root.querySelectorAll('[data-slot="json-viewer-line"]')).toHaveLength(201);
        expect(root.textContent).toContain('nested too deep to show');
    });

    it('offers no copy value on an empty string', () => {
        const { root } = view({ value: { notes: '' } });
        expect(line(root, 'notes').querySelectorAll('[data-slot="copy-button"]')).toHaveLength(1);
    });

    it('copies a value and a path', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        const { root } = view();
        const buttons = [
            ...line(root, 'customer.name').querySelectorAll<HTMLElement>(
                '[data-slot="copy-button"]',
            ),
        ];
        expect(buttons).toHaveLength(2);
        await act(async () => {
            fireEvent.click(buttons[0]!);
        });
        await act(async () => {
            fireEvent.click(buttons[1]!);
        });
        expect(writeText.mock.calls).toEqual([['Mara Linden'], ['customer.name']]);
    });

    it('keeps the inset ring on every inner control', () => {
        const { root } = view();
        expect(fold(root, 'customer').className).toContain('focus-visible:ring-inset');
        const copy = q(line(root, 'job'), '[data-slot="copy-button"]')!;
        expect(copy.className).toContain('focus-visible:ring-inset');
        expect(copy.className).toContain('focus-visible:ring-offset-0');
        expect(copy.className).not.toContain('focus-visible:ring-offset-2');
    });

    it('resets folds when the value is replaced', () => {
        const { root, rerender } = view();
        fireEvent.click(fold(root, 'customer'));
        rerender({ value: { ...payload } });
        expect(q(root, '[data-path="customer.name"]')).not.toBeNull();
    });

    it('keeps a fold the reader made across a re-render with the same value', () => {
        const { root, rerender } = view();
        fireEvent.click(fold(root, 'customer'));
        rerender({ label: 'Job payload' });
        expect(q(root, '[data-path="customer.name"]')).toBeNull();
    });

    it('draws no line numbers', () => {
        const { root } = view({ lineNumbers: false });
        expect(q(root, '[data-slot="json-viewer-gutter"]')).toBeNull();
        expect(root.style.getPropertyValue('--json-gutter')).toBe('0px');
    });

    it('draws no copy buttons', () => {
        const { root } = view({ copyable: false });
        expect(q(root, '[data-slot="json-viewer-actions"]')).toBeNull();
        expect(q(root, '[data-slot="copy-button"]')).toBeNull();
    });

    it('draws a top-level primitive', () => {
        const { root } = view({ value: 'Ready for pick-up' });
        const lines = root.querySelectorAll('[data-slot="json-viewer-line"]');
        expect(lines).toHaveLength(1);
        expect(lines[0]!.textContent).toContain('"Ready for pick-up"');
        expect(q(root, '[data-slot="json-viewer-fold"]')).toBeNull();
    });

    it('merges a consumer class', () => {
        const { root } = view({ className: 'max-h-64 rounded-none' });
        expect(root.className).toContain('max-h-64');
        expect(root.className).toContain('rounded-none');
        expect(root.className).not.toContain('rounded-[10px]');
    });
});

const workshop = {
    job: 1042,
    customer: { name: 'Mara Linden', phone: '0170 555 0142' },
    tasks: [
        { title: 'Replace brake pads', part: 'Brake pads, disc', minutes: 25 },
        { title: 'True the wheel', part: null, minutes: 40 },
        { title: 'Wrap the bar tape', part: 'Bar tape', minutes: 15 },
    ],
};

const key = (el: Element, name: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
};
const field = (root: ParentNode) =>
    q(root, '[data-slot="json-viewer-field"] input') as HTMLInputElement;
const type = (root: ParentNode, text: string) =>
    fireEvent.change(field(root), { target: { value: text } });
const hits = (root: ParentNode) => [...root.querySelectorAll('[data-slot="json-viewer-hit"]')];
const current = (root: ParentNode) => q(root, '[data-slot="json-viewer-hit"][data-current]');
const summary = (root: ParentNode) => q(root, '[data-slot="json-viewer-summary"]')!.textContent;
const pathOf = (el: Element | null) => el!.closest('[data-path]')!.getAttribute('data-path');

describe('JsonViewer toolbar', () => {
    it('draws no toolbar, error line or status with all three switches off', () => {
        const { root } = view({ value: workshop });
        expect(q(root, '[data-slot="json-viewer-toolbar"]')).toBeNull();
        expect(q(root, '[data-slot="json-viewer-status"]')).toBeNull();
        expect(q(root, 'input')).toBeNull();
    });

    describe('fold all', () => {
        it('collapses every node below the root and expands them again', () => {
            const { root } = view({ value: workshop, foldAll: true });
            const collapse = q(root, '[data-slot="json-viewer-collapse-all"]')!;
            const expand = q(root, '[data-slot="json-viewer-expand-all"]')!;
            expect(collapse.textContent).toBe('Collapse all');
            expect(expand.textContent).toBe('Expand all');
            fireEvent.click(collapse);
            expect(fold(root, '').getAttribute('aria-expanded')).toBe('true');
            expect(fold(root, 'customer').getAttribute('aria-expanded')).toBe('false');
            expect(fold(root, 'tasks').getAttribute('aria-expanded')).toBe('false');
            expect(q(root, '[data-path="tasks.0"]')).toBeNull();
            fireEvent.click(expand);
            expect(q(root, '[data-path="tasks.0.title"]')).not.toBeNull();
            expect(q(root, '[data-slot="json-viewer-field"]')).toBeNull();
        });

        it('expands what started folded', () => {
            const { root } = view({ value: workshop, foldAll: true, initiallyCollapsed: 1 });
            fireEvent.click(q(root, '[data-slot="json-viewer-expand-all"]')!);
            expect(q(root, '[data-path="tasks.2.minutes"]')).not.toBeNull();
        });

        it('takes its words from the label contract', () => {
            const { container } = render(
                <UiLabelsProvider
                    labels={{
                        jsonViewerExpandAll: 'Alle aufklappen',
                        jsonViewerCollapseAll: 'Alle zuklappen',
                    }}
                >
                    <JsonViewer value={workshop} label="Auftrag" foldAll />
                </UiLabelsProvider>,
            );
            expect(q(container, '[data-slot="json-viewer-expand-all"]')!.textContent).toBe(
                'Alle aufklappen',
            );
            expect(q(container, '[data-slot="json-viewer-collapse-all"]')!.textContent).toBe(
                'Alle zuklappen',
            );
        });
    });

    describe('search', () => {
        it('marks keys and primitive values, and counts them', () => {
            const { root } = view({ value: workshop, searchable: true });
            expect(q(root, '[data-slot="json-viewer-modes"]')).toBeNull();
            expect(field(root).getAttribute('aria-label')).toBe('Search the document');
            type(root, 'brake');
            expect(hits(root).map((hit) => hit.textContent)).toEqual(['brake', 'Brake']);
            expect(summary(root)).toBe('1 of 2');
            type(root, 'TITLE');
            expect(hits(root)).toHaveLength(3);
            expect(pathOf(hits(root)[0]!)).toBe('tasks.0.title');
        });

        it('draws a hit in the log viewer’s hit colours, never in a tone ink', () => {
            const { root } = view({ value: workshop, searchable: true });
            type(root, 'wheel');
            const hit = current(root)!;
            expect(hit.tagName).toBe('MARK');
            expect([...hit.classList]).toEqual(
                expect.arrayContaining([
                    'bg-(color:--syntax-attribute)/30',
                    'text-(--code-foreground)',
                    'shadow-[inset_0_-2px_0_var(--syntax-attribute)]',
                ]),
            );
        });

        it('walks the hits with Enter, Shift+Enter, the arrows and the buttons', () => {
            const { root } = view({ value: workshop, searchable: true });
            type(root, 't');
            const total = hits(root).length;
            expect(summary(root)).toBe(`1 of ${total}`);
            expect(key(field(root), 'Enter').defaultPrevented).toBe(true);
            expect(summary(root)).toBe(`2 of ${total}`);
            key(field(root), 'ArrowDown');
            expect(summary(root)).toBe(`3 of ${total}`);
            key(field(root), 'ArrowUp');
            key(field(root), 'Enter', { shiftKey: true });
            expect(summary(root)).toBe(`1 of ${total}`);
            key(field(root), 'Enter', { shiftKey: true });
            expect(summary(root)).toBe(`${total} of ${total}`);
            fireEvent.click(q(root, '[data-slot="json-viewer-next"]')!);
            expect(summary(root)).toBe(`1 of ${total}`);
            fireEvent.click(q(root, '[data-slot="json-viewer-previous"]')!);
            expect(summary(root)).toBe(`${total} of ${total}`);
        });

        it('unfolds the path to the current hit', () => {
            const { root } = view({ value: workshop, searchable: true, initiallyCollapsed: 1 });
            expect(q(root, '[data-path="tasks.1.title"]')).toBeNull();
            type(root, 'wheel');
            expect(current(root)).not.toBeNull();
            expect(pathOf(current(root))).toBe('tasks.1.title');
            expect(fold(root, 'customer').getAttribute('aria-expanded')).toBe('false');
        });

        it('scrolls the current hit into view inside its own region, not the page', () => {
            const { root } = view({ value: workshop, searchable: true });
            const region = q(root, '[data-slot="json-viewer-region"]')!;
            const pageScroll = vi.fn();
            Element.prototype.scrollIntoView = pageScroll;
            const original = HTMLElement.prototype.getBoundingClientRect;
            vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
                this: HTMLElement,
            ) {
                if (this === region) return new DOMRect(0, 0, 300, 100);
                if (this.dataset.slot === 'json-viewer-hit') return new DOMRect(10, 400, 40, 20);
                return original.call(this);
            });
            type(root, 'wheel');
            expect(region.scrollTop).toBe(360);
            expect(pageScroll).not.toHaveBeenCalled();
            vi.restoreAllMocks();
        });

        it('says when nothing matches, without marking the field invalid', () => {
            const { root } = view({ value: workshop, searchable: true });
            type(root, 'saddle');
            expect(summary(root)).toBe('No matches');
            expect(field(root).getAttribute('aria-invalid')).toBeNull();
            expect(q(root, '[data-slot="json-viewer-next"]')!.hasAttribute('disabled')).toBe(true);
        });

        it('clears a non-empty field on Escape and keeps the key from a dialog around it', () => {
            const outer = vi.fn();
            document.addEventListener('keydown', outer);
            const { root } = view({ value: workshop, searchable: true });
            type(root, 'wheel');
            const first = key(field(root), 'Escape');
            expect(first.defaultPrevented).toBe(true);
            expect(field(root).value).toBe('');
            expect(outer).not.toHaveBeenCalled();
            const second = key(field(root), 'Escape');
            expect(second.defaultPrevented).toBe(false);
            expect(outer).toHaveBeenCalledTimes(1);
            document.removeEventListener('keydown', outer);
        });

        it('never searches a masked value, but does search its key', () => {
            const { root } = view({
                value: workshop,
                searchable: true,
                maskedPaths: ['customer.phone'],
            });
            type(root, '0170');
            expect(hits(root)).toHaveLength(0);
            expect(summary(root)).toBe('No matches');
            type(root, 'phone');
            expect(hits(root)).toHaveLength(1);
            expect(document.body.innerHTML).not.toContain('0170');
        });

        it('reports the term and the current hit', () => {
            const onSearchChange = vi.fn();
            const onHitChange = vi.fn();
            const { root } = view({
                value: workshop,
                searchable: true,
                onSearchChange,
                onHitChange,
            });
            type(root, 'wheel');
            expect(onSearchChange).toHaveBeenLastCalledWith('wheel');
            expect(onHitChange).toHaveBeenLastCalledWith({
                index: 0,
                total: 1,
                path: ['tasks', 1, 'title'],
                part: 'value',
            });
            type(root, '');
            expect(onHitChange).toHaveBeenLastCalledWith(null);
        });

        it('reveals the first hit of a term given at the mount', () => {
            const { root } = view({
                value: workshop,
                searchable: true,
                search: 'wheel',
                initiallyCollapsed: 1,
            });
            expect(current(root)).not.toBeNull();
            expect(summary(root)).toBe('1 of 1');
        });

        it('takes the term from the parent', () => {
            const { root, rerender } = view({ value: workshop, searchable: true, search: 'bar' });
            expect(field(root).value).toBe('bar');
            expect(hits(root).length).toBeGreaterThan(0);
            rerender({ search: '' });
            expect(hits(root)).toHaveLength(0);
        });
    });

    describe('filter', () => {
        it('draws one result as that value', () => {
            const { root } = view({ value: workshop, filterable: true });
            expect(field(root).getAttribute('aria-label')).toBe('Filter expression');
            type(root, '.customer');
            expect(q(root, '[data-path="name"]')).not.toBeNull();
            expect(q(root, '[data-path="customer.name"]')).toBeNull();
            expect(summary(root)).toBe('1 result');
        });

        it('leaves a hole in a sparse array out of a filter, as out of the drawing', () => {
            // eslint-disable-next-line no-sparse-arrays
            const rack = { bikes: ['Roadster', , 'Tourer'] };
            const { root } = view({ value: rack, filterable: true });
            type(root, '.bikes[]');
            expect(summary(root)).toBe('Results: 2');
            type(root, '.bikes | length');
            expect(summary(root)).toBe('1 result');
            const region = q(root, '[data-slot="json-viewer-region"]')!;
            expect(region.textContent).toContain('2');
            expect(region.textContent).not.toContain('3');
        });

        it('draws several results as a list', () => {
            const { root } = view({ value: workshop, filterable: true });
            type(root, '.tasks[] | select(.minutes > 20) | .title');
            const text = root.querySelector('[data-slot="json-viewer-region"]')!.textContent;
            expect(text).toContain('"Replace brake pads"');
            expect(text).toContain('"True the wheel"');
            expect(text).not.toContain('Wrap the bar tape');
            expect(summary(root)).toBe('Results: 2');
        });

        it('says when a filter gives nothing, and draws no line', () => {
            const { root } = view({ value: workshop, filterable: true });
            type(root, '.tasks[] | select(.minutes > 90)');
            expect(summary(root)).toBe('No results');
            expect(root.querySelectorAll('[data-slot="json-viewer-line"]')).toHaveLength(0);
        });

        it('keeps the last valid result under an error line while the expression is unfinished', () => {
            const { root } = view({ value: workshop, filterable: true });
            type(root, '.customer');
            type(root, '.customer | select(');
            const error = q(root, '[data-slot="json-viewer-filter-error"]')!;
            expect(error.textContent).toBe('The expression is not finished.');
            expect(error.className).toContain('text-(--syntax-invalid)');
            expect(field(root).getAttribute('aria-invalid')).toBe('true');
            expect(field(root).getAttribute('aria-describedby')).toBe(error.id);
            expect(q(root, '[data-path="name"]')).not.toBeNull();
            type(root, '.job, .customer');
            expect(q(root, '[data-slot="json-viewer-filter-error"]')!.textContent).toBe(
                'Not supported in this filter, at position 5.',
            );
        });

        it('shows the unfiltered value for an empty expression', () => {
            const { root } = view({ value: workshop, filterable: true });
            type(root, '.customer');
            type(root, '  ');
            expect(q(root, '[data-path="customer.name"]')).not.toBeNull();
            expect(q(root, '[data-slot="json-viewer-filter-error"]')).toBeNull();
            expect(summary(root)).toBe('');
        });

        // The one case that draws a thousand lines: 1.4 s unloaded, and over the 5 s a case has
        // with the Vue suite and the React playground's running beside it (measured 2026-12-10).
        it('says when it stopped at the result limit', { timeout: 60_000 }, () => {
            const stock = { parts: Array.from({ length: 1005 }, (_, i) => `P-${i}`) };
            const { root } = view({ value: stock, filterable: true });
            type(root, '.parts[]');
            expect(q(root, '[data-slot="json-viewer-notice"]')!.textContent).toBe(
                'The results shown are limited to 1000.',
            );
            // The count is capped as the search's is, never a plain figure beside the notice.
            expect(summary(root)).toBe('Results: 1000+');
        });

        it('counts every match of a select over more items than the result limit', () => {
            const stock = {
                parts: Array.from({ length: 2000 }, (_, i) => ({
                    name: `P-${i}`,
                    quantity: i % 20,
                })),
            };
            const { root } = view({ value: stock, filterable: true, initiallyCollapsed: 1 });
            type(root, '.parts[] | select(.quantity > 18) | .name');
            expect(summary(root)).toBe('Results: 100');
            expect(q(root, '[data-slot="json-viewer-notice"]')).toBeNull();
        });

        it('scrolls the region back to the top when the result changes', () => {
            const { root } = view({ value: workshop, filterable: true });
            type(root, '.tasks');
            const region = q(root, '[data-slot="json-viewer-region"]') as HTMLElement;
            Object.defineProperty(region, 'scrollTop', {
                value: 120,
                writable: true,
                configurable: true,
            });
            type(root, '.tasks[]');
            expect(region.scrollTop).toBe(0);
        });

        it('reports the expression and whether it reads', () => {
            const onFilterChange = vi.fn();
            const onFilterState = vi.fn();
            const { root } = view({
                value: workshop,
                filterable: true,
                onFilterChange,
                onFilterState,
            });
            type(root, '.tasks[]');
            expect(onFilterChange).toHaveBeenLastCalledWith('.tasks[]');
            expect(onFilterState).toHaveBeenLastCalledWith({
                valid: true,
                error: null,
                results: 3,
                truncated: false,
            });
            type(root, '.tasks[');
            expect(onFilterState).toHaveBeenLastCalledWith({
                valid: false,
                error: { position: 7, reason: 'end' },
                results: 3,
                truncated: false,
            });
        });

        it('copies a filtered value and its path in the document', async () => {
            const writeText = vi.fn(() => Promise.resolve());
            vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
            const { root } = view({ value: workshop, filterable: true });
            type(root, '.customer');
            const buttons = line(root, 'name').querySelectorAll('[data-slot="copy-button"]');
            await act(async () => {
                fireEvent.click(buttons[0]!);
            });
            await act(async () => {
                fireEvent.click(buttons[1]!);
            });
            expect(writeText.mock.calls).toEqual([['Mara Linden'], ['customer.name']]);
        });

        describe('masking', () => {
            const masked = { value: workshop, filterable: true, maskedPaths: ['customer.phone'] };

            it('draws a masked result masked', () => {
                const { root } = view(masked);
                type(root, '.customer.phone');
                expect(q(root, '[data-slot="json-viewer-masked"]')).not.toBeNull();
                expect(document.body.innerHTML).not.toContain('0170');
            });

            it('draws a result that holds a masked value masked inside, and copies no value', () => {
                const { root } = view(masked);
                type(root, '.customer');
                expect(q(line(root, 'phone'), '[data-slot="json-viewer-masked"]')).not.toBeNull();
                expect(document.body.innerHTML).not.toContain('0170');
                expect(names()).not.toContain('Copy the document');
            });

            it('draws masked values masked among several results and in a descent', () => {
                const { root } = view(masked);
                type(root, '.customer[]');
                expect(root.querySelectorAll('[data-slot="json-viewer-masked"]')).toHaveLength(1);
                type(root, '..');
                expect(document.body.innerHTML).not.toContain('0170');
            });

            it('never matches a masked value in select, nor reads its length', () => {
                const { root } = view(masked);
                type(root, 'select(.customer.phone == "0170 555 0142") | .job');
                expect(summary(root)).toBe('No results');
                type(root, 'select(.customer.phone != "x") | .job');
                expect(summary(root)).toBe('No results');
                type(root, '.customer.phone | length');
                expect(summary(root)).toBe('No results');
            });

            it('masks by the predicate on the path in the document', () => {
                const isMasked = (path: (string | number)[]) => path.join('.') === 'tasks.1.title';
                const { root } = view({ value: workshop, filterable: true, isMasked });
                type(root, '.tasks[1]');
                expect(q(line(root, 'title'), '[data-slot="json-viewer-masked"]')).not.toBeNull();
                expect(document.body.innerHTML).not.toContain('True the wheel');
            });
        });
    });

    describe('search and filter together', () => {
        it('draws one field and a switch, and searches what the filter shows', () => {
            const { root } = view({ value: workshop, searchable: true, filterable: true });
            const modes = q(root, '[data-slot="json-viewer-modes"]')!;
            expect(modes.getAttribute('role')).toBe('group');
            expect(modes.getAttribute('aria-label')).toBe('Search or filter');
            const [search, filter] = [...modes.querySelectorAll('button')];
            expect(search!.getAttribute('aria-pressed')).toBe('true');
            expect(root.querySelectorAll('[data-slot="json-viewer-field"]')).toHaveLength(1);
            fireEvent.click(filter!);
            expect(filter!.getAttribute('aria-pressed')).toBe('true');
            expect(field(root).getAttribute('aria-label')).toBe('Filter expression');
            type(root, '.tasks[0]');
            fireEvent.click(search!);
            expect(field(root).value).toBe('');
            type(root, 'wheel');
            expect(summary(root)).toBe('No matches');
            type(root, 'brake');
            expect(summary(root)).toBe('1 of 2');
            expect(pathOf(current(root))).toBe('title');
        });
    });

    it('keeps the toolbar’s controls on an outset ring in the code ink', () => {
        const { root } = view({
            value: workshop,
            searchable: true,
            filterable: true,
            foldAll: true,
        });
        for (const control of root.querySelectorAll('[data-slot="json-viewer-toolbar"] button')) {
            expect(control.className).toContain('focus-visible:ring-(color:--code-foreground)');
            expect(control.className).toContain('focus-visible:ring-offset-(--code-surface)');
        }
        expect(field(root).className).toContain('focus-visible:ring-offset-(--code-surface)');
    });
});
