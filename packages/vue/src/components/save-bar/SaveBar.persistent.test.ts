import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import Button from '../button/Button.vue';
import SaveBar from './SaveBar.vue';

enableAutoUnmount(afterEach);
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

/** jsdom draws no box: give every element a 56px box, except one `collapsed` names. */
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
type Props = {
    error?: string;
    saveAndClose?: boolean;
    savedFor?: number;
    persistent?: boolean;
    discardable?: boolean;
    single?: boolean;
};
const bar = (state: State, props: Props = {}, secondary?: () => unknown) =>
    mount(SaveBar, {
        props: { state, ...props },
        slots: secondary ? { secondary } : {},
        attachTo: document.body,
    });
const visible = (wrapper: ReturnType<typeof bar>) =>
    wrapper.findAll('button').filter((button) => !button.element.hidden);
const words = (wrapper: ReturnType<typeof bar>) => visible(wrapper).map((b) => b.text());
const deleteButton = () =>
    h(Button, { type: 'button', variant: 'destructive', size: 'sm' }, () => 'Delete customer');

describe('SaveBar persistent', () => {
    it('draws the bar while clean, saying nothing, with Save enabled', () => {
        const wrapper = bar('clean', { persistent: true });
        expect(wrapper.attributes('role')).toBeUndefined();
        expect(wrapper.attributes('aria-label')).toBeUndefined();
        expect(wrapper.classes()).toEqual(
            expect.arrayContaining(['sticky', 'bottom-0', 'bg-card', 'border-t', 'rounded-b-xl']),
        );
        expect(wrapper.get('[role="status"]').text()).toBe('');
        expect(words(wrapper)).toEqual(['Save']);
        const save = visible(wrapper)[0]!;
        expect(save.attributes()).toMatchObject({ type: 'submit', name: 'intent', value: 'save' });
        expect(save.attributes('disabled')).toBeUndefined();
        expect(save.attributes('aria-disabled')).toBeUndefined();
    });

    it('keeps the intent contract while clean: the stay submit first, then the hidden one', () => {
        const wrapper = bar('clean', { persistent: true, saveAndClose: true });
        expect(words(wrapper)).toEqual(['Save and close', 'Save']);
        const submits = [
            ...(wrapper.element as HTMLElement).querySelectorAll<HTMLButtonElement>(
                '[type=submit]',
            ),
        ];
        expect(submits.map((submit) => [submit.value, submit.hidden])).toEqual([
            ['save', false],
            ['save-close', true],
        ]);
    });

    it('draws Discard only with discardable, which a bar that is not persistent keeps on', () => {
        expect(words(bar('dirty'))).toEqual(['Discard', 'Save']);
        expect(words(bar('dirty', { discardable: false }))).toEqual(['Save']);
        expect(words(bar('dirty', { persistent: true }))).toEqual(['Save']);
        expect(words(bar('dirty', { persistent: true, discardable: true }))).toEqual([
            'Discard',
            'Save',
        ]);
        expect(words(bar('error', { persistent: true, discardable: true }))).toEqual([
            'Discard',
            'Try again',
        ]);
        // Never while clean or saved.
        expect(words(bar('clean', { persistent: true, discardable: true }))).toEqual(['Save']);
        expect(words(bar('saved', { persistent: true, discardable: true }))).toEqual(['Save']);
    });

    it('names the region while dirty and disables Discard while saving', () => {
        const dirty = bar('dirty', { persistent: true, discardable: true });
        expect(dirty.attributes('role')).toBe('region');
        expect(dirty.attributes('aria-label')).toBe('Unsaved changes');
        const saving = bar('saving', { persistent: true, discardable: true, saveAndClose: true });
        const [discard, ...submits] = visible(saving);
        expect(discard!.attributes('disabled')).toBeDefined();
        for (const button of submits) {
            expect(button.attributes('disabled')).toBeUndefined();
            expect(button.attributes('aria-busy')).toBe('true');
        }
    });

    it('keeps its buttons after a save, and falls silent after savedFor', async () => {
        const wrapper = bar('saved', { persistent: true, saveAndClose: true, savedFor: 500 });
        expect(wrapper.attributes('aria-label')).toBe('Saved');
        expect(wrapper.get('[role="status"]').text()).toBe('Saved');
        expect(words(wrapper)).toEqual(['Save and close', 'Save']);
        await vi.advanceTimersByTimeAsync(500);
        expect(wrapper.attributes('role')).toBeUndefined();
        expect(wrapper.attributes('aria-label')).toBeUndefined();
        expect(wrapper.get('[role="status"]').text()).toBe('');
        expect(wrapper.classes()).toContain('sticky');
        expect(words(wrapper)).toEqual(['Save and close', 'Save']);
    });

    it('draws a given aria-label only while the bar is a region', async () => {
        const wrapper = mount(SaveBar, {
            props: { state: 'clean', persistent: true },
            attrs: { 'aria-label': 'Opening hours' },
        });
        expect(wrapper.attributes('aria-label')).toBeUndefined();
        await wrapper.setProps({ state: 'dirty' });
        expect(wrapper.attributes('aria-label')).toBe('Opening hours');
        await wrapper.setProps({ state: 'clean', persistent: false });
        expect(wrapper.attributes('aria-label')).toBeUndefined();
    });

    it('keeps the status element from clean to dirty', async () => {
        const wrapper = bar('clean', { persistent: true });
        const status = wrapper.get('[role="status"]').element;
        await wrapper.setProps({ state: 'dirty' });
        expect(wrapper.get('[role="status"]').element).toBe(status);
        expect(status.textContent).toBe('Unsaved changes');
    });
});

describe('SaveBar secondary', () => {
    it('draws the slot first in the row, in every state of a persistent bar', () => {
        const wrapper = bar('clean', { persistent: true, saveAndClose: true }, deleteButton);
        const slot = wrapper.get('[data-slot="save-bar-secondary"]');
        expect(wrapper.element.firstElementChild).toBe(slot.element);
        expect(slot.classes()).toEqual(['flex', 'gap-2']);
        expect(words(wrapper)).toEqual(['Delete customer', 'Save and close', 'Save']);
    });

    it('draws the tab order as the drawn order: secondary, Discard, Save and close, Save', () => {
        const wrapper = bar(
            'dirty',
            { persistent: true, discardable: true, saveAndClose: true },
            deleteButton,
        );
        const focusable = [
            ...(wrapper.element as HTMLElement).querySelectorAll<HTMLElement>('button'),
        ].filter((button) => !button.hidden && button.tabIndex >= 0);
        expect(focusable.map((button) => button.textContent)).toEqual([
            'Delete customer',
            'Discard',
            'Save and close',
            'Save',
        ]);
    });

    it('is drawn only while the bar is', async () => {
        const wrapper = bar('clean', {}, deleteButton);
        expect(wrapper.find('[data-slot="save-bar-secondary"]').exists()).toBe(false);
        await wrapper.setProps({ state: 'dirty' });
        expect(wrapper.find('[data-slot="save-bar-secondary"]').exists()).toBe(true);
    });

    it('follows a #secondary that a v-if brings in and takes out after mount', async () => {
        const shown = ref(false);
        const Host = defineComponent({
            setup: () => () =>
                h(
                    SaveBar,
                    { state: 'clean', persistent: true },
                    shown.value ? { secondary: deleteButton } : {},
                ),
        });
        const wrapper = mount(Host, { attachTo: document.body });
        const slot = () => wrapper.find('[data-slot="save-bar-secondary"]');
        expect(slot().exists()).toBe(false);
        shown.value = true;
        await wrapper.vm.$nextTick();
        expect(slot().exists()).toBe(true);
        expect(slot().text()).toBe('Delete customer');
        shown.value = false;
        await wrapper.vm.$nextTick();
        expect(slot().exists()).toBe(false);
    });

    it('draws no empty slot', () => {
        const wrapper = bar('clean', { persistent: true }, () => []);
        expect(wrapper.find('[data-slot="save-bar-secondary"]').exists()).toBe(false);
    });

    it('warns once in development when the slot holds a submit', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = bar('clean', { persistent: true }, () =>
            h(Button, { type: 'submit', size: 'sm' }, () => 'Delete customer'),
        );
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`secondary`');
        await wrapper.setProps({ state: 'dirty' });
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('takes a native button with no type for the submit it is', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        bar('clean', { persistent: true }, () => h('button', 'Delete customer'));
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('says nothing for type="button" controls, a Button with no type included', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        bar('clean', { persistent: true }, () => [
            h(Button, { size: 'sm' }, () => 'Cancel'),
            h('button', { type: 'button' }, 'Delete customer'),
        ]);
        expect(warn).not.toHaveBeenCalled();
    });
});

describe('SaveBar single', () => {
    it('draws one submit that saves and closes, so Enter saves and closes', () => {
        const wrapper = mount(
            {
                render: () =>
                    h('form', [
                        h('input', { name: 'part' }),
                        h(SaveBar, { state: 'dirty', persistent: true, single: true }),
                    ]),
            },
            { attachTo: document.body },
        );
        const form = wrapper.get('form').element as HTMLFormElement;
        const submits = form.querySelectorAll<HTMLButtonElement>('[type="submit"]');
        expect(submits).toHaveLength(1);
        expect(submits[0]!.value).toBe('save-close');
        expect(submits[0]!.name).toBe('intent');
        expect(submits[0]!.textContent).toBe('Save');
    });

    it('offers Try again of the same value after a failure', () => {
        const wrapper = bar('error', { single: true });
        expect(words(wrapper)).toEqual(['Discard', 'Try again']);
        expect(visible(wrapper)[1]!.attributes('value')).toBe('save-close');
    });

    it('ignores saveAndClose and warns once in development', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = bar('dirty', { persistent: true, single: true, saveAndClose: true });
        expect(words(wrapper)).toEqual(['Save']);
        expect(wrapper.element.querySelectorAll('[type="submit"]')).toHaveLength(1);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`single`');
        await wrapper.setProps({ state: 'saving' });
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('drops the top shadow, and nothing else', () => {
        const flat = bar('clean', { persistent: true, single: true }).classes();
        const docked = bar('clean', { persistent: true }).classes();
        expect(flat).toContain('shadow-none');
        expect(flat.filter((c) => c !== 'shadow-none')).toEqual(
            docked.filter((c) => !c.startsWith('shadow-')),
        );
    });
});

describe('SaveBar persistent focus', () => {
    it('hands the focus to Save when Discard leaves after a discard', async () => {
        layout();
        const wrapper = bar('dirty', { persistent: true, discardable: true });
        (visible(wrapper)[0]!.element as HTMLButtonElement).focus();
        await wrapper.setProps({ state: 'clean' });
        expect(document.activeElement?.textContent).toBe('Save');
        expect(wrapper.emitted('focus-lost')).toBeUndefined();
    });

    it('hands the focus to Save when Discard leaves after a save', async () => {
        layout();
        const wrapper = bar('dirty', { persistent: true, discardable: true });
        (visible(wrapper)[0]!.element as HTMLButtonElement).focus();
        await wrapper.setProps({ state: 'saved' });
        expect(document.activeElement?.textContent).toBe('Save');
    });

    it('hands the focus to Save when Discard is disabled while saving', async () => {
        layout();
        const wrapper = bar('dirty', { persistent: true, discardable: true });
        const discard = visible(wrapper)[0]!.element as HTMLButtonElement;
        expect(discard.textContent).toBe('Discard');
        discard.focus();
        await wrapper.setProps({ state: 'saving' });
        expect(discard.disabled).toBe(true);
        expect(document.activeElement?.textContent).toBe('Save');
        expect(wrapper.emitted('focus-lost')).toBeUndefined();
    });

    it('keeps the focus on the pressed submit through a save', async () => {
        layout();
        const wrapper = bar('dirty', { persistent: true, saveAndClose: true });
        const close = visible(wrapper)[0]!.element as HTMLButtonElement;
        close.focus();
        await wrapper.setProps({ state: 'saving' });
        await wrapper.setProps({ state: 'saved' });
        expect(document.activeElement).toBe(close);
        await vi.advanceTimersByTimeAsync(2000);
        expect(document.activeElement).toBe(close);
    });

    it('puts the focus on Try again when Save and close fails', async () => {
        layout();
        const wrapper = bar('dirty', { persistent: true, saveAndClose: true });
        (visible(wrapper)[0]!.element as HTMLButtonElement).focus();
        await wrapper.setProps({ state: 'error' });
        expect(document.activeElement?.textContent).toBe('Try again');
    });

    it("hands the focus to single's one submit", async () => {
        layout();
        const wrapper = bar('dirty', { persistent: true, discardable: true, single: true });
        (visible(wrapper)[0]!.element as HTMLButtonElement).focus();
        await wrapper.setProps({ state: 'clean' });
        expect((document.activeElement as HTMLButtonElement).value).toBe('save-close');
    });

    it('emits focus-lost once when the root draws no box', async () => {
        layout(isRoot);
        const wrapper = bar('dirty', { persistent: true, discardable: true });
        (visible(wrapper)[0]!.element as HTMLButtonElement).focus();
        await wrapper.setProps({ state: 'clean' });
        expect(wrapper.element.contains(document.activeElement)).toBe(false);
        expect(wrapper.emitted('focus-lost')).toEqual([[]]);
    });
});
