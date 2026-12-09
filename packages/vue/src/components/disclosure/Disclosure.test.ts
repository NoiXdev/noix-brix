import { enableAutoUnmount, mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';
import Disclosure from './Disclosure.vue';

enableAutoUnmount(afterEach);

const part = (root: Element | Document, name: string) =>
    root.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const trigger = () => part(document, 'disclosure-trigger') as HTMLButtonElement;

const mountIt = (options: Parameters<typeof mount<typeof Disclosure>>[1] = {}) =>
    mount(Disclosure, { attachTo: document.body, ...options });

describe('Disclosure', () => {
    it('starts shut and opens on a press', async () => {
        const wrapper = mountIt({ props: { summary: 'Parts used' }, slots: { default: 'Chain' } });
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        expect(wrapper.attributes('data-state')).toBe('closed');
        await wrapper.find('button').trigger('click');
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        expect(wrapper.attributes('data-state')).toBe('open');
        expect(trigger().getAttribute('data-state')).toBe('open');
        expect(part(document, 'disclosure-panel')?.textContent).toContain('Chain');
        await wrapper.find('button').trigger('click');
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('leaves Enter and Space to the button', async () => {
        const wrapper = mountIt({ props: { summary: 'Parts used' }, slots: { default: 'Chain' } });
        const button = wrapper.find('button');
        // Enter and Space are the button's own: the browser turns each into a click. A key handler
        // of the family's own would toggle twice, so a bare keydown must change nothing.
        expect(button.element.tagName).toBe('BUTTON');
        expect(button.attributes('type')).toBe('button');
        for (const key of ['Enter', ' ']) {
            await button.trigger('keydown', { key });
            expect(button.attributes('aria-expanded')).toBe('false');
            await button.trigger('click');
            expect(button.attributes('aria-expanded')).toBe('true');
            await button.trigger('click');
        }
    });

    it('starts open from v-model', () => {
        mountIt({ props: { open: true, summary: 'Parts used' }, slots: { default: 'Chain' } });
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        expect(part(document, 'disclosure-panel')).not.toBeNull();
    });

    it('takes open without a listener as a starting value', async () => {
        // `defineModel`: with no `update:open` listener the family keeps its own copy, so a press
        // toggles it, and the event is still reported. (React's `open` without `onOpenChange`
        // holds the panel; the difference is recorded in the design record.)
        const wrapper = mountIt({
            props: { open: true, summary: 'Parts used' },
            slots: { default: 'Chain' },
        });
        expect(part(document, 'disclosure-panel')).not.toBeNull();
        await wrapper.find('button').trigger('click');
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        expect(part(document, 'disclosure-panel')).toBeNull();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        await wrapper.find('button').trigger('click');
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
    });

    it('follows a controlled open', async () => {
        const wrapper = mountIt({
            props: { open: false, summary: 'Parts used', 'onUpdate:open': () => {} },
            slots: { default: 'Chain' },
        });
        expect(part(document, 'disclosure-panel')).toBeNull();
        await wrapper.setProps({ open: true });
        expect(part(document, 'disclosure-panel')).not.toBeNull();
        await wrapper.setProps({ open: false });
        expect(part(document, 'disclosure-panel')).toBeNull();
    });

    it('reports what the user asked for', async () => {
        const wrapper = mountIt({
            props: { open: false, summary: 'Parts used', 'onUpdate:open': () => {} },
            slots: { default: 'Chain' },
        });
        await wrapper.find('button').trigger('click');
        expect(wrapper.emitted('update:open')).toEqual([[true]]);
        // The caller owns the state: it did not change.
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        await wrapper.setProps({ open: true });
        await wrapper.find('button').trigger('click');
        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    });

    it('names its panel only while it is open', async () => {
        const wrapper = mountIt({ props: { summary: 'Parts used' }, slots: { default: 'Chain' } });
        expect(trigger().hasAttribute('aria-controls')).toBe(false);
        await wrapper.find('button').trigger('click');
        const panel = part(document, 'disclosure-panel')!;
        expect(panel.id).not.toBe('');
        expect(trigger().getAttribute('aria-controls')).toBe(panel.id);
    });

    it('renders no panel while shut', () => {
        mountIt({
            props: { summary: 'Parts used' },
            slots: { default: '<input data-testid="inside">' },
        });
        expect(part(document, 'disclosure-panel')).toBeNull();
        expect(document.querySelector('[data-testid="inside"]')).toBeNull();
    });

    describe('returns focus to the summary when it closes around the focus', () => {
        it('when the caller closes it while an input in the panel holds focus', async () => {
            const wrapper = mountIt({
                props: { open: true, summary: 'Parts used', 'onUpdate:open': () => {} },
                slots: { default: '<input data-testid="inside">' },
            });
            document.querySelector<HTMLInputElement>('[data-testid="inside"]')!.focus();
            expect(document.activeElement?.getAttribute('data-testid')).toBe('inside');
            await wrapper.setProps({ open: false });
            await nextTick();
            expect(document.activeElement).toBe(trigger());
        });

        it('when a button inside the panel closes it', async () => {
            const Host = defineComponent({
                setup() {
                    const open = ref(true);
                    return () =>
                        h(
                            Disclosure,
                            {
                                open: open.value,
                                'onUpdate:open': (v: boolean) => (open.value = v),
                                summary: 'Parts used',
                            },
                            {
                                default: () =>
                                    h(
                                        'button',
                                        {
                                            'data-testid': 'done',
                                            onClick: () => (open.value = false),
                                        },
                                        'Done',
                                    ),
                            },
                        );
                },
            });
            mount(Host, { attachTo: document.body });
            const done = document.querySelector<HTMLButtonElement>('[data-testid="done"]')!;
            done.focus();
            done.click();
            await nextTick();
            await nextTick();
            expect(document.activeElement).toBe(trigger());
        });

        it('moves nothing when it closes while the focus is outside the panel', async () => {
            const outside = document.createElement('input');
            document.body.append(outside);
            const wrapper = mountIt({
                props: { open: true, summary: 'Parts used', 'onUpdate:open': () => {} },
                slots: { default: 'Chain' },
            });
            outside.focus();
            await wrapper.setProps({ open: false });
            await nextTick();
            expect(document.activeElement).toBe(outside);
            outside.remove();
        });
    });

    it('wraps the button in the heading titleAs names', () => {
        const plain = mountIt({ props: { summary: 'A' } });
        expect(part(document, 'disclosure-heading')?.tagName).toBe('DIV');
        plain.unmount();
        mountIt({ props: { summary: 'A', titleAs: 'h3' } });
        const heading = part(document, 'disclosure-heading')!;
        expect(heading.tagName).toBe('H3');
        expect(heading.contains(trigger())).toBe(true);
    });

    it('takes the summary from the slot over the prop', () => {
        mountIt({ props: { summary: 'Prop' }, slots: { summary: 'Slot' } });
        expect(part(document, 'disclosure-summary')?.textContent).toBe('Slot');
    });

    it('draws the end slot after the summary, and nothing without it', () => {
        const wrapper = mountIt({
            props: { summary: 'Parts used' },
            slots: { end: '<b data-testid="count">3</b>' },
        });
        const summary = part(document, 'disclosure-summary')!;
        const end = part(document, 'disclosure-end')!;
        expect(end.textContent).toBe('3');
        expect(
            summary.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(end.className).toContain('ms-auto');
        wrapper.unmount();
        mountIt({ props: { summary: 'Parts used' }, slots: { end: ['  '] } });
        expect(part(document, 'disclosure-end')).toBeNull();
    });

    // Slot presence is read on every render, never cached: a slot that arrives after mount is
    // drawn then, also when a wrapper forwards it only while it has one.
    it('draws an end slot that arrives after mount', async () => {
        const show = ref(false);
        const Host = defineComponent({
            components: { Disclosure },
            setup: () => ({ show }),
            template:
                '<Disclosure summary="Parts"><template v-if="show" #end>3</template>Chain</Disclosure>',
        });
        mount(Host, { attachTo: document.body });
        expect(part(document, 'disclosure-end')).toBeNull();
        show.value = true;
        await nextTick();
        expect(part(document, 'disclosure-end')?.textContent).toBe('3');
        show.value = false;
        await nextTick();
        expect(part(document, 'disclosure-end')).toBeNull();
    });

    it('takes a summary slot a wrapper forwards only when it has one', async () => {
        const show = ref(false);
        const Wrapper = defineComponent({
            components: { Disclosure },
            template:
                '<Disclosure summary="Fallback"><template v-if="$slots.summary" #summary><slot name="summary" /></template>Chain</Disclosure>',
        });
        const Host = defineComponent({
            components: { Wrapper },
            setup: () => ({ show }),
            template: '<Wrapper><template v-if="show" #summary>Slot words</template></Wrapper>',
        });
        mount(Host, { attachTo: document.body });
        expect(part(document, 'disclosure-summary')?.textContent).toBe('Fallback');
        show.value = true;
        await nextTick();
        expect(part(document, 'disclosure-summary')?.textContent).toBe('Slot words');
    });

    it('turns the caret only when motion is allowed', async () => {
        const wrapper = mountIt({ props: { summary: 'A' } });
        const caret = () => part(document, 'disclosure-caret')!;
        const classes = () => caret().getAttribute('class')!.split(/\s+/);
        expect(classes()).toContain('motion-safe:transition-transform');
        expect(classes()).toContain('motion-safe:duration-150');
        expect(classes()).not.toContain('transition-transform');
        expect(classes()).toContain('-rotate-90');
        expect(caret().getAttribute('stroke-width')).toBe('2.5');
        await wrapper.find('button').trigger('click');
        expect(classes()).not.toContain('-rotate-90');
    });

    it('keeps an open panel open when disabled and ignores presses', async () => {
        const wrapper = mountIt({
            props: { open: true, disabled: true, summary: 'A', 'onUpdate:open': () => {} },
            slots: { default: 'Chain' },
        });
        expect(trigger().disabled).toBe(true);
        expect(part(document, 'disclosure-panel')).not.toBeNull();
        await wrapper.find('button').trigger('click');
        expect(wrapper.emitted('update:open')).toBeUndefined();
        expect(part(document, 'disclosure-panel')).not.toBeNull();
    });

    it('uses the focus recipe on the trigger', () => {
        mountIt({ props: { summary: 'A' } });
        const classes = trigger().getAttribute('class')!.split(/\s+/);
        for (const c of [
            'outline-none',
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'focus-visible:ring-offset-background',
            'disabled:opacity-50',
            'disabled:cursor-not-allowed',
            'hover:bg-muted',
            'text-foreground',
        ]) {
            expect(classes).toContain(c);
        }
    });

    it('puts the caller attributes and class on the root', () => {
        const wrapper = mountIt({
            props: { summary: 'A' },
            attrs: { class: 'mine', 'data-testid': 'root' },
        });
        expect(wrapper.classes()).toContain('mine');
        expect(wrapper.attributes('data-testid')).toBe('root');
        expect(wrapper.attributes('data-slot')).toBe('disclosure');
    });
});
