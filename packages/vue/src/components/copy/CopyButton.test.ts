import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { provideUiLabels } from '../../labels';
import CopyButton from './CopyButton.vue';

const mounted: VueWrapper[] = [];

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
    vi.unstubAllGlobals();
    vi.useRealTimers();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function mountButton(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(CopyButton, {
        props: {
            value: 'https://workshop.example.test/jobs/1042',
            label: 'Copy job link',
            ...props,
        },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const button = (): HTMLButtonElement =>
    document.querySelector<HTMLButtonElement>('[data-slot="copy-button"]')!;
const rawStatus = (): string =>
    document.querySelector('[data-slot="copy-status"]')!.textContent ?? '';
// A repeated message is told apart from the last by a zero-width mark, which a reader ignores.
const status = (): string => rawStatus().replaceAll('\u200B', '');
const tip = (): HTMLElement | null => document.querySelector('[data-slot="tooltip"]');
const settle = async (ms = 0): Promise<void> => {
    await vi.advanceTimersByTimeAsync(ms);
    await flushPromises();
};
const press = async (): Promise<void> => {
    button().click();
    await settle();
};

describe('CopyButton', () => {
    it('copies the value and says so for two seconds', async () => {
        const writeText = stubClipboard();
        const wrapper = mountButton();
        expect(status()).toBe('');
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(false);
        await press();
        expect(writeText).toHaveBeenCalledWith('https://workshop.example.test/jobs/1042');
        expect(status()).toBe('Copied');
        const tick = button().querySelector('svg')!;
        expect(tick.classList.contains('text-success')).toBe(true);
        expect(tick.innerHTML).toContain('m5 12 5 5 9-10');
        expect(wrapper.emitted('copied')).toEqual([['https://workshop.example.test/jobs/1042']]);
        await settle(1999);
        expect(status()).toBe('Copied');
        await settle(2);
        expect(status()).toBe('');
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(false);
    });

    it('prefers getValue and awaits it', async () => {
        const writeText = stubClipboard();
        const wrapper = mountButton({
            getValue: () => new Promise<string>((resolve) => setTimeout(() => resolve('late'), 50)),
        });
        button().click();
        await settle();
        expect(writeText).not.toHaveBeenCalled();
        await settle(60);
        expect(writeText).toHaveBeenCalledWith('late');
        expect(wrapper.emitted('copied')).toEqual([['late']]);
    });

    it('keeps its name while it shows Copied', async () => {
        stubClipboard();
        mountButton();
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
        mountButton();
        expect(tip()).toBeNull();
        await press();
        expect(tip()).not.toBeNull();
        expect(button().getAttribute('data-state')).not.toBe('closed');
        await settle(2100);
        expect(tip()).toBeNull();
    });

    it('refuses without claiming Copied when the clipboard is absent', async () => {
        vi.stubGlobal('navigator', { platform: 'MacIntel' });
        const wrapper = mountButton();
        await press();
        expect(status()).toBe('Copying did not work.');
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(false);
        expect(wrapper.emitted('copied')).toBeUndefined();
        expect(wrapper.emitted('copy-failed')).toHaveLength(1);
    });

    it('refuses when the write is rejected', async () => {
        stubClipboard(() => Promise.reject(new Error('denied')));
        const wrapper = mountButton();
        await press();
        expect(status()).toBe('Copying did not work.');
        expect(wrapper.emitted('copy-failed')).toHaveLength(1);
    });

    it('refuses when getValue throws', async () => {
        stubClipboard();
        const wrapper = mountButton({
            getValue: () => {
                throw new Error('no value');
            },
        });
        await press();
        expect(button().querySelector('svg')?.classList.contains('text-success')).toBe(false);
        expect(status()).toBe('Copying did not work.');
        expect(wrapper.emitted('copy-failed')).toHaveLength(1);
        const rejected = mountButton({ getValue: () => Promise.reject(new Error('no value')) });
        document.querySelectorAll<HTMLButtonElement>('[data-slot="copy-button"]')[1]!.click();
        await settle();
        expect(rejected.emitted('copy-failed')).toHaveLength(1);
    });

    it('restarts the window on a second press', async () => {
        stubClipboard();
        mountButton();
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
        const wrapper = mountButton();
        const made = vi.spyOn(globalThis, 'setTimeout');
        await press();
        const window = made.mock.results[made.mock.calls.findIndex(([, ms]) => ms === 2000)]!
            .value as ReturnType<typeof setTimeout>;
        const cleared = vi.spyOn(globalThis, 'clearTimeout');
        wrapper.unmount();
        mounted.pop();
        expect(cleared).toHaveBeenCalledWith(window);
        made.mockRestore();
        cleared.mockRestore();
    });

    it('draws a label with the labelled form', async () => {
        stubClipboard();
        mountButton({ labelled: true, label: 'Copy link' });
        expect(button().getAttribute('data-variant')).toBe('outline');
        expect(button().getAttribute('data-size')).toBe('sm');
        expect(button().textContent).toContain('Copy link');
        expect(button().getAttribute('aria-label')).toBe('Copy link');
        expect(document.querySelector('[data-slot="tooltip"]')).toBeNull();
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
            const wrapper = mountButton({ size });
            expect(wrapper.get('[data-slot="copy-button"]').attributes('data-size')).toBe(slot);
            expect(wrapper.get('[data-slot="copy-button"]').attributes('data-variant')).toBe(
                'ghost',
            );
            wrapper.unmount();
            mounted.pop();
        }
    });

    it('re-inks itself on the code surface', async () => {
        stubClipboard();
        mountButton({ surface: 'code' });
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
        mountButton({ disabled: true });
        expect(button().disabled).toBe(true);
        await press();
        expect(writeText).not.toHaveBeenCalled();
        expect(status()).toBe('');
    });

    it('merges a class onto the button and runs a consumer click first', async () => {
        stubClipboard();
        const order: string[] = [];
        const writeText = stubClipboard(() => {
            order.push('write');
            return Promise.resolve();
        });
        mountButton({}, { class: 'ms-2', onClick: () => order.push('consumer') });
        expect(button().classList.contains('ms-2')).toBe(true);
        await press();
        expect(order).toEqual(['consumer', 'write']);
        expect(writeText).toHaveBeenCalledTimes(1);
    });

    it('takes its words from the label contract', async () => {
        stubClipboard();
        const wrapper = mount(
            defineComponent({
                setup() {
                    provideUiLabels({ copy: 'Kopieren', copied: 'Kopiert' });
                    return () => h(CopyButton, { value: 'x' });
                },
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        expect(nameOf(button())).toBe('Kopieren');
        await press();
        expect(status()).toBe('Kopiert');
    });

    it('refuses a value that is not non-empty text, from the value or from a getter', async () => {
        const bad: unknown[] = [undefined, null, 42, { a: 1 }, ''];
        for (const value of bad) {
            for (const kind of ['value', 'sync', 'async'] as const) {
                const writeText = stubClipboard();
                const props: Record<string, unknown> =
                    kind === 'value'
                        ? { value }
                        : kind === 'sync'
                          ? { value: 'x', getValue: () => value }
                          : { value: 'x', getValue: () => Promise.resolve(value) };
                const wrapper = mountButton(props);
                document.querySelector<HTMLButtonElement>('[data-slot="copy-button"]')!.click();
                await settle();
                const label = `${String(value)} via ${kind}`;
                expect(writeText, label).not.toHaveBeenCalled();
                expect(wrapper.emitted('copied'), label).toBeUndefined();
                expect(wrapper.emitted('copy-failed'), label).toHaveLength(1);
                expect(status(), label).toBe('Copying did not work.');
                wrapper.unmount();
                mounted.pop();
                document.body.innerHTML = '';
            }
        }
        stubClipboard();
        const bare = mountButton({ value: undefined });
        await press();
        expect(bare.emitted('copied')).toBeUndefined();
    });

    it('announces a repeated message again', async () => {
        vi.stubGlobal('navigator', { platform: 'Win32' });
        mountButton();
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
        const first = mountButton();
        await press();
        expect(tip()?.textContent).toContain('Copying did not work.');
        // Nothing was selected, so no key is named: pressing it would copy nothing.
        expect(tip()?.textContent).not.toMatch(/Ctrl|Press/);
        expect(nameOf(button())).toBe('Copy job link');
        await settle(2100);
        expect(tip()).toBeNull();
        first.unmount();
        mounted.pop();
        mountButton({ labelled: true, label: 'Copy link' });
        await press();
        expect(button().textContent).toContain('Copying did not work.');
        expect(button().textContent).not.toMatch(/Ctrl|Press/);
        expect(status()).toBe('Copying did not work.');
        expect(button().getAttribute('aria-label')).toBe('Copy link');
    });

    it('takes a wording for the failure from its caller', async () => {
        vi.stubGlobal('navigator', { platform: 'Win32' });
        mountButton({ failedLabel: 'Show it, then press {keys}.' });
        await press();
        expect(status()).toBe('Show it, then press Ctrl+C.');
    });

    it('does nothing after an unmount while the getter is pending', async () => {
        const writeText = stubClipboard();
        let release: (text: string) => void = () => {};
        const wrapper = mountButton({
            getValue: () => new Promise<string>((resolve) => (release = resolve)),
        });
        button().click();
        await settle();
        wrapper.unmount();
        mounted.pop();
        release('late');
        await settle();
        expect(writeText).not.toHaveBeenCalled();
        expect(wrapper.emitted('copied')).toBeUndefined();
    });

    it('puts a space between Copied and the name in the tooltip text', async () => {
        stubClipboard();
        mountButton();
        await press();
        expect(tip()?.textContent).toContain('Copied Copy job link');
    });

    it("keeps the family's own data-slot and the tooltip's name against a consumer's", () => {
        stubClipboard();
        mountButton({}, { 'data-slot': 'mine', 'aria-label': 'Mine' });
        expect(button()).not.toBeNull();
        expect(button().getAttribute('aria-label')).toBeNull();
        expect(nameOf(button())).toBe('Copy job link');
    });
});

describe('CopyButton types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const props: Partial<InstanceType<typeof CopyButton>['$props']> = {
            // @ts-expect-error — the button is given `type="button"` after a consumer's attributes
            type: 'submit',
        };
        expect(props).toBeTruthy();
    });
});

describe('CopyButton link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof CopyButton>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
