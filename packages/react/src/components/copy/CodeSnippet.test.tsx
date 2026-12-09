import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { CodeSnippet } from './CodeSnippet';

installDomShims();

const CODE = 'workshop-labels pair "bench-2"\nworkshop-labels print --job 1042';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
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
    window.getSelection()?.removeAllRanges();
});

const $ = (slot: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
const press = async (): Promise<void> => {
    await act(async () => {
        fireEvent.click($('copy-button')!);
        await vi.advanceTimersByTimeAsync(0);
    });
};

describe('CodeSnippet', () => {
    it('draws the code on the code surface', () => {
        render(<CodeSnippet code={CODE} />);
        const code = $('code-snippet-code')!;
        expect(code.tagName).toBe('PRE');
        expect(code.textContent).toBe(CODE);
        for (const cls of [
            'bg-(--code-surface)',
            'text-(--code-foreground)',
            'font-mono',
            'whitespace-pre',
            'overflow-auto',
            'pe-12',
            'rounded-[10px]',
        ])
            expect(code.classList.contains(cls), cls).toBe(true);
        expect($('code-snippet')!.classList.contains('relative')).toBe(true);
    });

    it('is a tab stop with the recipe ring', () => {
        render(<CodeSnippet code={CODE} />);
        const code = $('code-snippet-code')!;
        expect(code.getAttribute('tabindex')).toBe('0');
        for (const cls of [
            'outline-none',
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'focus-visible:ring-offset-background',
        ])
            expect(code.classList.contains(cls), cls).toBe(true);
    });

    it('keeps the copy button outside the scroller', () => {
        render(<CodeSnippet code={CODE} />);
        const button = $('copy-button')!;
        expect($('code-snippet-code')!.contains(button)).toBe(false);
        expect($('code-snippet')!.contains(button)).toBe(true);
        expect(button.classList.contains('absolute')).toBe(true);
        expect(button.classList.contains('top-1.5')).toBe(true);
        expect(button.classList.contains('end-1.5')).toBe(true);
        expect(button.classList.contains('text-(--code-foreground)')).toBe(true);
        expect(button.getAttribute('data-size')).toBe('icon-sm');
    });

    it('copies the code and names the button', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        const onCopied = vi.fn();
        render(<CodeSnippet code={CODE} onCopied={onCopied} />);
        await press();
        expect(writeText).toHaveBeenCalledWith(CODE);
        expect(onCopied).toHaveBeenCalledWith(CODE);
        expect($('copy-status')!.textContent).toBe('Copied');
        const name = document.getElementById($('copy-button')!.getAttribute('aria-labelledby')!)!;
        expect(name.textContent).toContain('Copy the code');
    });

    it('selects the code when copying fails', async () => {
        vi.stubGlobal('navigator', { platform: 'MacIntel' });
        const onCopyFailed = vi.fn();
        render(<CodeSnippet code={CODE} onCopyFailed={onCopyFailed} />);
        await press();
        expect(window.getSelection()?.toString()).toBe(CODE);
        expect($('copy-hint')!.textContent).toBe('Press ⌘+C to copy.');
        expect(onCopyFailed).toHaveBeenCalledTimes(1);
    });
});
