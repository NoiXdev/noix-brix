import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CodeSnippet from './CodeSnippet.vue';

const mounted: VueWrapper[] = [];
const CODE = 'workshop-labels pair "bench-2"\nworkshop-labels print --job 1042';

const observers: Observer[] = [];
class Observer {
    disconnected = false;
    constructor(readonly callback: () => void) {
        observers.push(this);
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {
        this.disconnected = true;
    }
}
/** Makes the code wider than its box, as a long line does, and lets the observers see it. */
function overflow(wide: boolean): void {
    const code = document.querySelector<HTMLElement>('[data-slot="code-snippet-code"]')!;
    Object.defineProperty(code, 'scrollWidth', { configurable: true, value: wide ? 900 : 100 });
    Object.defineProperty(code, 'clientWidth', { configurable: true, value: 300 });
    for (const observer of observers) observer.callback();
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    observers.length = 0;
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    window.getSelection()?.removeAllRanges();
});

function mountSnippet(props: Record<string, unknown> = {}) {
    const wrapper = mount(CodeSnippet, {
        props: { code: CODE, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}
const $ = (slot: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
const press = async (): Promise<void> => {
    $('copy-button')!.click();
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();
};

describe('CodeSnippet', () => {
    it('draws the code on the code surface', () => {
        mountSnippet();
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

    it('is a tab stop with a name only while it overflows, and has the recipe ring', async () => {
        mountSnippet();
        const code = $('code-snippet-code')!;
        expect(code.getAttribute('tabindex')).toBeNull();
        expect(code.getAttribute('role')).toBeNull();
        overflow(true);
        await flushPromises();
        expect(code.getAttribute('tabindex')).toBe('0');
        expect(code.getAttribute('role')).toBe('region');
        expect(code.getAttribute('aria-label')).toBe('Code snippet');
        overflow(false);
        await flushPromises();
        expect(code.getAttribute('tabindex')).toBeNull();
        expect(code.getAttribute('aria-label')).toBeNull();
        for (const cls of [
            'outline-none',
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'focus-visible:ring-offset-background',
        ])
            expect(code.classList.contains(cls), cls).toBe(true);
    });

    it('lets go of its observer on unmount', () => {
        const wrapper = mountSnippet();
        const mine = observers.filter((observer) => !observer.disconnected);
        expect(mine.length).toBeGreaterThan(0);
        wrapper.unmount();
        mounted.pop();
        expect(observers.every((observer) => observer.disconnected)).toBe(true);
    });

    it('says the keys aloud, as the hint does', async () => {
        vi.stubGlobal('navigator', { platform: 'Win32' });
        mountSnippet();
        await press();
        expect($('copy-status')!.textContent!.replaceAll('\u200B', '')).toBe(
            $('copy-hint')!.textContent,
        );
    });

    it('keeps the copy button outside the scroller', () => {
        mountSnippet();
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
        const wrapper = mountSnippet();
        await press();
        expect(writeText).toHaveBeenCalledWith(CODE);
        expect(wrapper.emitted('copied')).toEqual([[CODE]]);
        expect($('copy-status')!.textContent).toBe('Copied');
        expect($('copy-button')!.getAttribute('aria-labelledby')).not.toBeNull();
        const name = document.getElementById($('copy-button')!.getAttribute('aria-labelledby')!)!;
        expect(name.textContent).toContain('Copy the code');
    });

    it('selects the code when copying fails', async () => {
        vi.stubGlobal('navigator', { platform: 'MacIntel' });
        const wrapper = mountSnippet();
        await press();
        expect(window.getSelection()?.toString()).toBe(CODE);
        expect($('copy-hint')!.textContent).toBe('Press ⌘+C to copy.');
        expect(wrapper.emitted('copy-failed')).toHaveLength(1);
    });
});
