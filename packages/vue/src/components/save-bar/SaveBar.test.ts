import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import SaveBar from './SaveBar.vue';

enableAutoUnmount(afterEach);
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

/**
 * jsdom draws no box at all. Give every element a 56px box, except one `collapsed` names, which
 * keeps its client rect at no height, as a root kept collapsed with `h-0 overflow-hidden` does.
 */
function layout(collapsed: (element: Element) => boolean = () => false): void {
    vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
        return [{ height: collapsed(this) ? 0 : 56 }] as unknown as DOMRectList;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        return { height: collapsed(this) ? 0 : 56 } as DOMRect;
    });
}
const isRoot = (element: Element) => element.getAttribute('data-slot') === 'save-bar';

type State = 'clean' | 'dirty' | 'saving' | 'saved' | 'error';
const bar = (
    state: State,
    props: { error?: string; saveAndClose?: boolean; savedFor?: number } = {},
) => mount(SaveBar, { props: { state, ...props } });

describe('SaveBar', () => {
    it('mounts the status before it has text', () => {
        const wrapper = bar('clean');
        expect(wrapper.find('[role="status"]').exists()).toBe(true);
        expect(wrapper.find('[role="region"]').exists()).toBe(false);
        expect(wrapper.attributes('data-slot')).toBe('save-bar');
    });

    it("keeps today's nothing while clean", () => {
        const wrapper = bar('clean');
        expect(wrapper.find('[role="region"]').exists()).toBe(false);
        expect(wrapper.get('[role="status"]').text()).toBe('');
        expect(wrapper.find('button').exists()).toBe(false);
        expect(wrapper.classes()).toEqual([]);
    });

    it('draws a named region with the unsaved status while dirty', () => {
        const wrapper = bar('dirty');
        const region = wrapper.get('[role="region"]');
        expect(region.attributes('aria-label')).toBe('Unsaved changes');
        expect(region.classes()).toEqual(
            expect.arrayContaining(['sticky', 'bottom-0', 'z-10', 'bg-card', 'rounded-b-xl']),
        );
        expect(wrapper.get('[role="status"]').text()).toBe('Unsaved changes');
        expect(wrapper.findAll('button').map((button) => button.text())).toEqual([
            'Discard',
            'Save',
        ]);
    });

    it('makes Save the default button and says which button submitted', async () => {
        const submitters: (string | undefined)[] = [];
        const wrapper = mount(
            {
                render: () =>
                    h(
                        'form',
                        {
                            onSubmit: (event: SubmitEvent) => {
                                event.preventDefault();
                                submitters.push((event.submitter as HTMLButtonElement)?.value);
                            },
                        },
                        [
                            h('input', { name: 'workshop' }),
                            h(SaveBar, { state: 'dirty', saveAndClose: true }),
                        ],
                    ),
            },
            { attachTo: document.body },
        );
        const form = wrapper.get('form').element as HTMLFormElement;
        // The default button, which Enter in a field presses, is the first submit in tree order.
        expect(form.querySelector<HTMLButtonElement>('[type="submit"]')!.value).toBe('save');
        const visible = wrapper.findAll('button').filter((button) => !button.element.hidden);
        expect(visible.map((button) => button.text())).toEqual([
            'Discard',
            'Save and close',
            'Save',
        ]);
        const [discard, saveClose, save] = visible;
        expect(discard!.attributes('type')).toBe('button');
        expect(saveClose!.attributes('type')).toBe('button');
        expect(save!.attributes()).toMatchObject({ type: 'submit', name: 'intent', value: 'save' });
        const request = vi.spyOn(form, 'requestSubmit');
        await saveClose!.trigger('click');
        expect(request).toHaveBeenCalledTimes(1);
        await save!.trigger('click');
        expect(submitters).toEqual(['save-close', 'save']);
    });

    it('emits discard', async () => {
        const wrapper = bar('dirty');
        await wrapper.findAll('button')[0]!.trigger('click');
        expect(wrapper.emitted('discard')).toHaveLength(1);
    });

    it('keeps the submits focusable and busy while saving, and disables Discard', () => {
        const wrapper = bar('saving', { saveAndClose: true });
        const buttons = wrapper.findAll('button').filter((button) => !button.element.hidden);
        expect(buttons).toHaveLength(3);
        expect(buttons[0]!.attributes('disabled')).toBeDefined();
        for (const button of buttons.slice(1)) {
            expect(button.attributes('disabled')).toBeUndefined();
            expect(button.attributes('aria-disabled')).toBe('true');
            expect(button.attributes('aria-busy')).toBe('true');
        }
        const status = wrapper.get('[role="status"]');
        expect(status.text()).toBe('Saving…');
        expect(status.find('svg').attributes('aria-hidden')).toBe('true');
        expect(status.find('[role="status"] [role="status"]').exists()).toBe(false);
    });

    it('never drops the focus to the page when the pressed button leaves', async () => {
        layout();
        const wrapper = mount(SaveBar, { props: { state: 'dirty' }, attachTo: document.body });
        const save = wrapper.findAll('button').at(-1)!.element as HTMLButtonElement;
        save.focus();
        await wrapper.setProps({ state: 'saving' });
        expect(document.activeElement).toBe(save);
        await wrapper.setProps({ state: 'saved' });
        expect(document.activeElement).toBe(wrapper.element);
        expect(wrapper.attributes('tabindex')).toBe('-1');
    });

    it('names the focused region by its state once it is saved', async () => {
        layout();
        const wrapper = mount(SaveBar, { props: { state: 'dirty' }, attachTo: document.body });
        const save = wrapper.findAll('button').at(-1)!.element as HTMLButtonElement;
        save.focus();
        await wrapper.setProps({ state: 'saving' });
        expect(wrapper.attributes('aria-label')).toBe('Unsaved changes');
        await wrapper.setProps({ state: 'saved' });
        expect(document.activeElement).toBe(wrapper.element);
        expect(wrapper.attributes('aria-label')).toBe('Saved');
    });

    it('puts the focus on Try again when Save and close fails', async () => {
        layout();
        const wrapper = mount(SaveBar, {
            props: { state: 'dirty', saveAndClose: true },
            attachTo: document.body,
        });
        const close = wrapper.findAll('button').find((b) => b.text() === 'Save and close')!;
        (close.element as HTMLButtonElement).focus();
        await wrapper.setProps({ state: 'saving' });
        expect(document.activeElement).toBe(close.element);
        await wrapper.setProps({ state: 'error', error: 'the shop is offline' });
        const retry = wrapper.findAll('button').find((b) => b.text() === 'Try again')!;
        expect(document.activeElement).toBe(retry.element);
    });

    it('keeps the focus on Try again when Save fails', async () => {
        const wrapper = mount(SaveBar, { props: { state: 'dirty' }, attachTo: document.body });
        const save = wrapper.findAll('button').at(-1)!.element as HTMLButtonElement;
        save.focus();
        await wrapper.setProps({ state: 'saving' });
        await wrapper.setProps({ state: 'error', error: 'the shop is offline' });
        expect(document.activeElement!.textContent).toBe('Try again');
    });

    it('focuses a root that draws a box, and emits no focus-lost', async () => {
        layout();
        const wrapper = mount(SaveBar, { props: { state: 'dirty' }, attachTo: document.body });
        const save = wrapper.findAll('button').at(-1)!.element as HTMLButtonElement;
        save.focus();
        await wrapper.setProps({ state: 'saving' });
        await wrapper.setProps({ state: 'saved' });
        expect(document.activeElement).toBe(wrapper.element);
        expect(wrapper.emitted('focus-lost')).toBeUndefined();
    });

    it('never focuses a root that draws no box, and emits focus-lost once', async () => {
        layout(isRoot);
        const wrapper = mount(SaveBar, { props: { state: 'dirty' }, attachTo: document.body });
        const discard = wrapper.findAll('button')[0]!.element as HTMLButtonElement;
        discard.focus();
        await wrapper.setProps({ state: 'clean' });
        expect(document.activeElement).not.toBe(wrapper.element);
        expect(wrapper.element.contains(document.activeElement)).toBe(false);
        expect(wrapper.emitted('focus-lost')).toEqual([[]]);
        await wrapper.setProps({ savedFor: 1000 });
        await wrapper.setProps({ state: 'dirty' });
        expect(wrapper.emitted('focus-lost')).toHaveLength(1);
    });

    it('never focuses Try again inside a root that draws no box', async () => {
        layout(isRoot);
        const wrapper = mount(SaveBar, {
            props: { state: 'dirty', saveAndClose: true },
            attachTo: document.body,
        });
        const close = wrapper.findAll('button').find((b) => b.text() === 'Save and close')!;
        (close.element as HTMLButtonElement).focus();
        await wrapper.setProps({ state: 'saving' });
        await wrapper.setProps({ state: 'error', error: 'the shop is offline' });
        expect(wrapper.element.contains(document.activeElement)).toBe(false);
        expect(wrapper.emitted('focus-lost')).toHaveLength(1);
    });

    it('emits focus-lost once when the focused root loses its box', async () => {
        let collapsed = false;
        layout((element) => collapsed && isRoot(element));
        const wrapper = mount(SaveBar, { props: { state: 'dirty' }, attachTo: document.body });
        const save = wrapper.findAll('button').at(-1)!.element as HTMLButtonElement;
        save.focus();
        await wrapper.setProps({ state: 'saving' });
        await wrapper.setProps({ state: 'saved' });
        expect(document.activeElement).toBe(wrapper.element);
        expect(wrapper.emitted('focus-lost')).toBeUndefined();
        collapsed = true;
        await wrapper.setProps({ state: 'clean' });
        expect(wrapper.emitted('focus-lost')).toHaveLength(1);
        await wrapper.setProps({ savedFor: 1000 });
        expect(wrapper.emitted('focus-lost')).toHaveLength(1);
    });

    it('lets the buttons wrap and pads by the safe area', () => {
        const wrapper = bar('dirty');
        expect(wrapper.classes()).toContain('pb-[calc(0.625rem+env(safe-area-inset-bottom))]');
        const buttons = wrapper.get('button').element.parentElement!;
        expect([...buttons.classList]).toEqual(
            expect.arrayContaining(['flex-wrap', 'justify-end']),
        );
    });

    it('takes a name of your own for the region', () => {
        const wrapper = mount(SaveBar, {
            props: { state: 'dirty' },
            attrs: { 'aria-label': 'Opening hours: unsaved changes' },
        });
        expect(wrapper.get('[role="region"]').attributes('aria-label')).toBe(
            'Opening hours: unsaved changes',
        );
    });

    it('marks the status line with a slot of its own', () => {
        const wrapper = bar('dirty');
        expect(wrapper.get('[role="status"]').attributes('data-slot')).toBe('save-bar-status');
    });

    it('keeps the changes on error and offers a retry', () => {
        const wrapper = bar('error', { error: 'the workshop is offline' });
        expect(wrapper.find('[role="region"]').exists()).toBe(true);
        const status = wrapper.get('[role="status"]');
        expect(status.text()).toBe('Could not save: the workshop is offline');
        expect(status.classes()).toContain('text-destructive');
        const buttons = wrapper.findAll('button');
        expect(buttons.map((button) => button.text())).toEqual(['Discard', 'Try again']);
        expect(buttons[1]!.attributes()).toMatchObject({
            type: 'submit',
            name: 'intent',
            value: 'save',
        });
    });

    it('says it could not save without a reason', () => {
        const wrapper = bar('error');
        expect(wrapper.get('[role="status"]').text()).toBe('Could not save');
    });

    it('leaves after savedFor', async () => {
        const wrapper = bar('saved');
        expect(wrapper.get('[role="status"]').text()).toBe('Saved');
        expect(wrapper.findAll('button')).toHaveLength(0);
        await vi.advanceTimersByTimeAsync(1999);
        expect(wrapper.find('[role="region"]').exists()).toBe(true);
        await vi.advanceTimersByTimeAsync(1);
        expect(wrapper.find('[role="region"]').exists()).toBe(false);
        expect(wrapper.get('[role="status"]').text()).toBe('');
    });

    it('clears the timer on any state change', async () => {
        const wrapper = bar('saved', { savedFor: 500 });
        await vi.advanceTimersByTimeAsync(400);
        await wrapper.setProps({ state: 'dirty' });
        await vi.advanceTimersByTimeAsync(50);
        await wrapper.setProps({ state: 'saved' });
        // The first timer would have fired at 500; only a cleared one leaves the bar up at 520.
        await vi.advanceTimersByTimeAsync(70);
        expect(wrapper.find('[role="region"]').exists()).toBe(true);
        await vi.advanceTimersByTimeAsync(430);
        expect(wrapper.find('[role="region"]').exists()).toBe(false);
    });

    it('clears a running timer when it unmounts', () => {
        const wrapper = bar('saved');
        expect(vi.getTimerCount()).toBe(1);
        wrapper.unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('keeps the status element from clean to dirty', async () => {
        const wrapper = bar('clean');
        const status = wrapper.get('[role="status"]').element;
        await wrapper.setProps({ state: 'dirty' });
        expect(wrapper.get('[role="status"]').element).toBe(status);
        expect(status.textContent).toBe('Unsaved changes');
    });

    it('keeps one status element across the states', async () => {
        const wrapper = bar('dirty');
        const status = wrapper.get('[role="status"]').element;
        await wrapper.setProps({ state: 'saving' });
        await wrapper.setProps({ state: 'saved' });
        expect(wrapper.get('[role="status"]').element).toBe(status);
    });
});

describe('SaveBar hydrated from a server render', () => {
    // Fails if: the saved clock is armed on the client from the first render's setup no more,
    // or the server's markup and the client's first render part.
    it('hydrates the saved state without a warning and still leaves after savedFor', async () => {
        const root = () => h(SaveBar, { state: 'saved' });
        vi.stubGlobal('document', undefined);
        vi.stubGlobal('window', undefined);
        let html: string;
        try {
            html = await renderToString(createSSRApp(root));
        } finally {
            vi.unstubAllGlobals();
        }
        expect(vi.getTimerCount()).toBe(0);
        const messages: unknown[] = [];
        vi.spyOn(console, 'warn').mockImplementation((...args) => void messages.push(args[0]));
        vi.spyOn(console, 'error').mockImplementation((...args) => void messages.push(args[0]));
        const container = document.createElement('div');
        container.innerHTML = html;
        document.body.append(container);
        const app = createSSRApp(root);
        app.mount(container);
        try {
            expect(messages).toEqual([]);
            expect(container.querySelector('[role="status"]')?.textContent).toBe('Saved');
            await vi.advanceTimersByTimeAsync(1999);
            expect(container.querySelector('[role="status"]')?.textContent).toBe('Saved');
            await vi.advanceTimersByTimeAsync(1);
            await nextTick();
            expect(container.querySelector('[role="status"]')?.textContent).toBe('');
        } finally {
            app.unmount();
            container.remove();
            vi.restoreAllMocks();
        }
    });
});
