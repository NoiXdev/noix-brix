import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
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

describe('JsonViewer', () => {
    it('draws the document on the code surface', () => {
        const { root } = view();
        expect(root.className).toContain('bg-(--code-surface)');
        expect(q(line(root, 'job'), '.text-\\(--syntax-keyword\\)')!.textContent).toBe('"job"');
        expect(q(line(root, 'job'), '.text-\\(--syntax-number\\)')!.textContent).toBe('1042');
        expect(q(line(root, 'status'), '.text-\\(--syntax-string\\)')!.textContent).toBe('"ready"');
        expect(q(line(root, 'paid'), '.text-\\(--syntax-number\\)')!.textContent).toBe('false');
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
            '3 items',
        );
        expect(q(line(root, 'customer'), '[data-slot="json-viewer-count"]')!.textContent).toBe(
            '2 keys',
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
