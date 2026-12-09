import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { CopyButton } from './CopyButton';

installDomShims();

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

/** The accessible name of `el`: `aria-labelledby`, else `aria-label`, else its text; hidden parts skipped. */
function nameOf(el: Element): string {
    const text = (node: Node): string => {
        if (node.nodeType === 3) return node.textContent ?? '';
        if (!(node instanceof Element) || node.getAttribute('aria-hidden') === 'true') return '';
        return [...node.childNodes].map(text).join('');
    };
    const ids = el.getAttribute('aria-labelledby');
    if (ids) {
        return ids
            .split(/\s+/)
            .map((id) => document.getElementById(id))
            .filter((node): node is HTMLElement => node !== null)
            .map((node) => [...node.childNodes].map(text).join(''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
    }
    return el.getAttribute('aria-label') ?? text(el).trim();
}

function stubClipboard(write: (text: string) => Promise<void> = () => Promise.resolve()) {
    const writeText = vi.fn(write);
    vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
    return writeText;
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

const VALUE = 'https://workshop.example.test/jobs/1042';
const button = (): HTMLButtonElement =>
    document.querySelector<HTMLButtonElement>('[data-slot="copy-button"]')!;
const rawStatus = (): string =>
    document.querySelector('[data-slot="copy-status"]')!.textContent ?? '';
// A repeated message is told apart from the last by a zero-width mark, which a reader ignores.
const status = (): string => rawStatus().replaceAll('\u200B', '');
const tip = (): HTMLElement | null => document.querySelector('[data-slot="tooltip"]');
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const press = async (): Promise<void> => {
    await act(async () => {
        fireEvent.click(button());
        await vi.advanceTimersByTimeAsync(0);
    });
};
const ui = (props: Partial<Parameters<typeof CopyButton>[0]> = {}) => (
    <CopyButton value={VALUE} label="Copy job link" {...props} />
);

describe('CopyButton', () => {
    it('copies the value and says so for two seconds', async () => {
        const writeText = stubClipboard();
        const onCopied = vi.fn();
        render(ui({ onCopied }));
        expect(status()).toBe('');
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(false);
        await press();
        expect(writeText).toHaveBeenCalledWith(VALUE);
        expect(status()).toBe('Copied');
        const tick = button().querySelector('svg')!;
        expect(tick.classList.contains('text-success')).toBe(true);
        expect(tick.innerHTML).toContain('m5 12 5 5 9-10');
        expect(onCopied).toHaveBeenCalledWith(VALUE);
        await settle(1999);
        expect(status()).toBe('Copied');
        await settle(2);
        expect(status()).toBe('');
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(false);
    });

    it('prefers getValue and awaits it', async () => {
        const writeText = stubClipboard();
        const onCopied = vi.fn();
        render(
            ui({
                onCopied,
                getValue: () =>
                    new Promise<string>((resolve) => setTimeout(() => resolve('late'), 50)),
            }),
        );
        fireEvent.click(button());
        await settle();
        expect(writeText).not.toHaveBeenCalled();
        await settle(60);
        expect(writeText).toHaveBeenCalledWith('late');
        expect(onCopied).toHaveBeenCalledWith('late');
    });

    it('keeps its name while it shows Copied', async () => {
        stubClipboard();
        render(ui());
        expect(nameOf(button())).toBe('Copy job link');
        await press();
        expect(status()).toBe('Copied');
        expect(tip()?.textContent).toContain('Copied');
        expect(nameOf(button())).toBe('Copy job link');
        await settle(2100);
        expect(nameOf(button())).toBe('Copy job link');
    });

    it('opens its tooltip for the copied window', async () => {
        stubClipboard();
        render(ui());
        expect(tip()).toBeNull();
        await press();
        expect(tip()).not.toBeNull();
        await settle(2100);
        expect(tip()).toBeNull();
    });

    it('refuses without claiming Copied when the clipboard is absent', async () => {
        vi.stubGlobal('navigator', { platform: 'MacIntel' });
        const onCopied = vi.fn();
        const onCopyFailed = vi.fn();
        render(ui({ onCopied, onCopyFailed }));
        await press();
        expect(status()).toBe('Copying did not work.');
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(false);
        expect(onCopied).not.toHaveBeenCalled();
        expect(onCopyFailed).toHaveBeenCalledTimes(1);
    });

    it('refuses when the write is rejected', async () => {
        stubClipboard(() => Promise.reject(new Error('denied')));
        const onCopyFailed = vi.fn();
        render(ui({ onCopyFailed }));
        await press();
        expect(status()).toBe('Copying did not work.');
        expect(onCopyFailed).toHaveBeenCalledTimes(1);
    });

    it('refuses when getValue throws', async () => {
        stubClipboard();
        const onCopyFailed = vi.fn();
        const { unmount } = render(
            ui({
                onCopyFailed,
                getValue: () => {
                    throw new Error('no value');
                },
            }),
        );
        await press();
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(false);
        expect(status()).toBe('Copying did not work.');
        expect(onCopyFailed).toHaveBeenCalledTimes(1);
        unmount();
        const again = vi.fn();
        render(ui({ onCopyFailed: again, getValue: () => Promise.reject(new Error('no value')) }));
        await press();
        expect(again).toHaveBeenCalledTimes(1);
    });

    it('restarts the window on a second press', async () => {
        stubClipboard();
        render(ui());
        await press();
        await settle(1500);
        await press();
        await settle(1500);
        expect(status()).toBe('Copied');
        await settle(600);
        expect(status()).toBe('');
    });

    it('clears its timer on unmount', async () => {
        stubClipboard();
        const { unmount } = render(ui());
        const made = vi.spyOn(globalThis, 'setTimeout');
        await press();
        const window = made.mock.results[made.mock.calls.findIndex(([, ms]) => ms === 2000)]!
            .value as ReturnType<typeof setTimeout>;
        const cleared = vi.spyOn(globalThis, 'clearTimeout');
        unmount();
        expect(cleared).toHaveBeenCalledWith(window);
        made.mockRestore();
        cleared.mockRestore();
    });

    it('draws a label with the labelled form', async () => {
        stubClipboard();
        render(ui({ labelled: true, label: 'Copy link' }));
        expect(button().getAttribute('data-variant')).toBe('outline');
        expect(button().getAttribute('data-size')).toBe('sm');
        expect(button().textContent).toContain('Copy link');
        expect(button().getAttribute('aria-label')).toBe('Copy link');
        expect(tip()).toBeNull();
        await press();
        expect(button().textContent).toContain('Copied');
        expect(button().getAttribute('aria-label')).toBe('Copy link');
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(true);
    });

    it('draws the three sizes', () => {
        for (const [size, slot] of [
            ['default', 'icon'],
            ['sm', 'icon-sm'],
            ['xs', 'icon-xs'],
        ] as const) {
            const { unmount } = render(ui({ size }));
            expect(button().getAttribute('data-size')).toBe(slot);
            expect(button().getAttribute('data-variant')).toBe('ghost');
            unmount();
        }
    });

    it('re-inks itself on the code surface', async () => {
        stubClipboard();
        render(ui({ surface: 'code' }));
        expect(button().classList.contains('focus-visible:ring-(color:--code-foreground)')).toBe(
            true,
        );
        expect(button().classList.contains('text-(--code-foreground)')).toBe(true);
        await press();
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(false);
        expect(status()).toBe('Copied');
    });

    it('does nothing while disabled', async () => {
        const writeText = stubClipboard();
        render(ui({ disabled: true }));
        expect(button().disabled).toBe(true);
        await press();
        expect(writeText).not.toHaveBeenCalled();
        expect(status()).toBe('');
    });

    it('merges a class onto the button and runs a consumer click first', async () => {
        const order: string[] = [];
        const writeText = stubClipboard(() => {
            order.push('write');
            return Promise.resolve();
        });
        render(ui({ className: 'ms-2', onClick: () => order.push('consumer') }));
        expect(button().classList.contains('ms-2')).toBe(true);
        await press();
        expect(order).toEqual(['consumer', 'write']);
        expect(writeText).toHaveBeenCalledTimes(1);
    });

    it('takes its words from the label contract', async () => {
        stubClipboard();
        render(
            <UiLabelsProvider labels={{ copy: 'Kopieren', copied: 'Kopiert' }}>
                <CopyButton value="x" />
            </UiLabelsProvider>,
        );
        expect(nameOf(button())).toBe('Kopieren');
        await press();
        expect(status()).toBe('Kopiert');
    });

    it('refuses a value that is not non-empty text, from the value or from a getter', async () => {
        const bad: unknown[] = [undefined, null, 42, { a: 1 }, ''];
        for (const value of bad) {
            for (const kind of ['value', 'sync', 'async'] as const) {
                const writeText = stubClipboard();
                const onCopied = vi.fn();
                const onCopyFailed = vi.fn();
                const props =
                    kind === 'value'
                        ? { value: value as string }
                        : kind === 'sync'
                          ? { value: 'x', getValue: () => value as string }
                          : { value: 'x', getValue: () => Promise.resolve(value as string) };
                const { unmount } = render(ui({ ...props, onCopied, onCopyFailed }));
                await press();
                const label = `${String(value)} via ${kind}`;
                expect(writeText, label).not.toHaveBeenCalled();
                expect(onCopied, label).not.toHaveBeenCalled();
                expect(onCopyFailed, label).toHaveBeenCalledTimes(1);
                expect(status(), label).toBe('Copying did not work.');
                unmount();
            }
        }
    });

    it('announces a repeated message again', async () => {
        vi.stubGlobal('navigator', { platform: 'Win32' });
        render(ui());
        await press();
        const first = rawStatus();
        await press();
        expect(status()).toBe('Copying did not work.');
        expect(rawStatus()).not.toBe(first);
        stubClipboard();
        await press();
        const copied = rawStatus();
        await press();
        expect(rawStatus()).not.toBe(copied);
    });

    it('shows a sighted user that the copy failed', async () => {
        vi.stubGlobal('navigator', { platform: 'Win32' });
        const { unmount } = render(ui());
        await press();
        expect(tip()?.textContent).toContain('Copying did not work.');
        // Nothing was selected, so no key is named: pressing it would copy nothing.
        expect(tip()?.textContent).not.toMatch(/Ctrl|Press/);
        expect(nameOf(button())).toBe('Copy job link');
        await settle(2100);
        expect(tip()).toBeNull();
        unmount();
        render(ui({ labelled: true, label: 'Copy link' }));
        await press();
        expect(button().textContent).toContain('Copying did not work.');
        expect(button().textContent).not.toMatch(/Ctrl|Press/);
        expect(status()).toBe('Copying did not work.');
        expect(button().getAttribute('aria-label')).toBe('Copy link');
    });

    it('takes a wording for the failure from its caller', async () => {
        vi.stubGlobal('navigator', { platform: 'Win32' });
        render(ui({ failedLabel: 'Show it, then press {keys}.' }));
        await press();
        expect(status()).toBe('Show it, then press Ctrl+C.');
    });

    it('does nothing after an unmount while the getter is pending', async () => {
        const writeText = stubClipboard();
        const onCopied = vi.fn();
        let release: (text: string) => void = () => {};
        const { unmount } = render(
            ui({ onCopied, getValue: () => new Promise<string>((resolve) => (release = resolve)) }),
        );
        fireEvent.click(button());
        await settle();
        unmount();
        release('late');
        await settle();
        expect(writeText).not.toHaveBeenCalled();
        expect(onCopied).not.toHaveBeenCalled();
    });

    it('copies and clears its window under StrictMode', async () => {
        const writeText = stubClipboard();
        render(<StrictMode>{ui()}</StrictMode>);
        await press();
        expect(writeText).toHaveBeenCalledTimes(1);
        expect(status()).toBe('Copied');
        await settle(2100);
        expect(status()).toBe('');
    });

    it('puts a space between Copied and the name in the tooltip text', async () => {
        stubClipboard();
        render(ui());
        await press();
        expect(tip()?.textContent).toContain('Copied Copy job link');
    });

    it("keeps the tooltip's name against a consumer's aria-label", () => {
        stubClipboard();
        render(ui({ ...({ 'aria-label': 'Mine' } as object) }));
        expect(button().getAttribute('aria-label')).toBeNull();
        expect(nameOf(button())).toBe('Copy job link');
    });
});
