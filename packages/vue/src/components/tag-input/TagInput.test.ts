import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { Dialog } from '../dialog';
import FormField from '../form-field/FormField.vue';
import TagInput from './TagInput.vue';

const LOWER = /^[a-z0-9-]+$/;
const validate = (tag: string) =>
    LOWER.test(tag) ? undefined : 'Tags take lowercase letters, digits and dashes.';

const mounted: VueWrapper[] = [];
afterEach(() => {
    vi.useRealTimers();
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
});

/** Mounts the field with its own model, so every change is drawn, and records each one. */
function render(props: Record<string, unknown> = {}) {
    const changes: string[][] = [];
    const refusals: (string | null)[] = [];
    const model = ref<string[]>((props.modelValue as string[]) ?? []);
    const Host = defineComponent({
        setup() {
            return () =>
                h(TagInput, {
                    ...props,
                    modelValue: model.value,
                    'onUpdate:modelValue': (next: string[]) => {
                        changes.push(next);
                        model.value = next;
                    },
                    'onRefusal-change': (message: string | null) => refusals.push(message),
                });
        },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    const input = () => wrapper.get<HTMLInputElement>('[data-slot="tag-input-input"]');
    return { wrapper, changes, refusals, model, input };
}

/** Types `text` and presses `key`, the way a person does: the text lands, then the key. */
async function type(wrapper: VueWrapper, text: string, key?: string) {
    const input = wrapper.get<HTMLInputElement>('[data-slot="tag-input-input"]');
    await input.setValue(text);
    if (key) await input.trigger('keydown', { key });
    await nextTick();
}

function paste(wrapper: VueWrapper, text: string) {
    const input = wrapper.get('[data-slot="tag-input-input"]').element;
    const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
    input.dispatchEvent(event);
    return nextTick();
}

const removeButtons = (wrapper: VueWrapper) =>
    wrapper.findAll<HTMLButtonElement>('[data-slot="tag-input-chips"] li button');

describe('TagInput', () => {
    it('commits on Enter and on a comma, trimmed, and never the separator', async () => {
        const { wrapper, changes, input } = render();
        await type(wrapper, ' warranty ', ',');
        await type(wrapper, 'e-bike', 'Enter');
        expect(changes.at(-1)).toEqual(['warranty', 'e-bike']);
        expect(input().element.value).toBe('');
        await type(wrapper, '   ', 'Enter');
        expect(changes).toHaveLength(2);
    });

    it('takes other separators, and splits text that arrives with one in it', async () => {
        const { wrapper, changes, input } = render({ separators: [',', ';'] });
        await type(wrapper, 'brakes', ';');
        expect(changes.at(-1)).toEqual(['brakes']);
        await type(wrapper, 'wheels,tyr');
        expect(changes.at(-1)).toEqual(['brakes', 'wheels']);
        expect(input().element.value).toBe('tyr');
    });

    it('keeps refused text and clears the refusal on the next keystroke', async () => {
        const { wrapper, changes, refusals, input } = render({ validate });
        await type(wrapper, 'Rear Brake!', 'Enter');
        expect(input().element.value).toBe('Rear Brake!');
        expect(refusals).toEqual(['Tags take lowercase letters, digits and dashes.']);
        expect(changes).toEqual([]);
        expect(wrapper.get('[data-slot="tag-input-box"]').attributes('aria-invalid')).toBe('true');
        expect(input().attributes('aria-invalid')).toBe('true');
        await type(wrapper, 'Rear Brake!x');
        expect(refusals.at(-1)).toBeNull();
        expect(
            wrapper.get('[data-slot="tag-input-box"]').attributes('aria-invalid'),
        ).toBeUndefined();
    });

    it('normalises before validating', async () => {
        const { wrapper, changes, refusals } = render({
            validate,
            normalise: (tag: string) => tag.toLowerCase().replace(/\s+/g, '-'),
        });
        await type(wrapper, 'Rear Brake', 'Enter');
        expect(refusals).toEqual([]);
        expect(changes.at(-1)).toEqual(['rear-brake']);
    });

    it('marks a duplicate without refusing, ignoring case', async () => {
        vi.useFakeTimers();
        const { wrapper, changes, refusals, input } = render({
            modelValue: ['warranty', 'e-bike'],
        });
        await type(wrapper, 'Warranty', 'Enter');
        expect(changes).toEqual([]);
        expect(refusals).toEqual([]);
        expect(input().element.value).toBe('Warranty');
        const status = wrapper.get('[data-slot="tag-input-status"]');
        expect(status.text()).toBe('Warranty is already a tag.');
        expect(input().attributes('aria-describedby')).toContain(status.attributes('id'));
        const chip = wrapper.findAll('[data-slot="tag-input-chips"] li')[0]!.element
            .firstElementChild!;
        expect(chip.className).toContain('motion-safe:ring-warning');
        vi.advanceTimersByTime(1200);
        await nextTick();
        expect(chip.className).not.toContain('motion-safe:ring-warning');
        await type(wrapper, 'Warrantyx');
        expect(wrapper.find('[data-slot="tag-input-status"]').exists()).toBe(false);
    });

    it('compares exactly with caseSensitive', async () => {
        const { wrapper, changes } = render({ modelValue: ['warranty'], caseSensitive: true });
        await type(wrapper, 'Warranty', 'Enter');
        expect(changes.at(-1)).toEqual(['warranty', 'Warranty']);
    });

    it('splits a paste and keeps the first refused part', async () => {
        const { wrapper, changes, refusals, input } = render({
            modelValue: ['warranty'],
            validate,
        });
        await paste(wrapper, 'tubeless, wheel-true\nRush!');
        expect(changes.at(-1)).toEqual(['warranty', 'tubeless', 'wheel-true']);
        expect(input().element.value).toBe('Rush!');
        expect(refusals).toEqual(['Tags take lowercase letters, digits and dashes.']);
        await nextTick();
        expect(wrapper.get('[role="status"]').text()).toBe('Tags added: 2, refused: 1');
    });

    it('lets a paste with no separator land as text', async () => {
        const { wrapper, changes } = render();
        await paste(wrapper, 'tubeless');
        expect(changes).toEqual([]);
    });

    it('does not commit on Tab or on blur', async () => {
        const { wrapper, changes, input } = render();
        await type(wrapper, 'warranty', 'Tab');
        await input().trigger('blur');
        expect(changes).toEqual([]);
        expect(input().element.value).toBe('warranty');
    });

    it('commits on blur with commitOnBlur', async () => {
        const { wrapper, changes } = render({ commitOnBlur: true });
        await type(wrapper, 'warranty');
        await wrapper.get('[data-slot="tag-input-input"]').trigger('blur');
        expect(changes.at(-1)).toEqual(['warranty']);
    });

    it('skips a locked tag on Backspace, and draws its lock and reason', async () => {
        const { wrapper, changes } = render({
            modelValue: ['warranty', 'booked-online'],
            isLocked: (tag: string) => tag === 'booked-online',
            lockedReason: () => 'set by the booking form',
        });
        const lockedChip = wrapper.findAll('[data-slot="tag-input-chips"] li')[1]!;
        expect(lockedChip.find('button').exists()).toBe(false);
        expect(lockedChip.text()).toContain('set by the booking form');
        await wrapper.get('[data-slot="tag-input-input"]').trigger('keydown', { key: 'Backspace' });
        expect(changes.at(-1)).toEqual(['booked-online']);
    });

    it('names each remove button after its tag, and removes from it', async () => {
        const { wrapper, changes } = render({ modelValue: ['warranty', 'e-bike'] });
        const buttons = removeButtons(wrapper);
        expect(buttons.map((b) => b.attributes('aria-label'))).toEqual([
            'Remove tag warranty',
            'Remove tag e-bike',
        ]);
        await buttons[0]!.trigger('click');
        expect(changes.at(-1)).toEqual(['e-bike']);
        await nextTick();
        await nextTick();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag e-bike');
    });

    it('moves from the input to the last remove button and back', async () => {
        const { wrapper, input } = render({ modelValue: ['warranty', 'e-bike'] });
        input().element.focus();
        await input().trigger('keydown', { key: 'ArrowLeft' });
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag e-bike');
        await removeButtons(wrapper)[1]!.trigger('keydown', { key: 'ArrowRight' });
        expect(document.activeElement).toBe(input().element);
    });

    it('reads only at max, and keeps the chips removable', async () => {
        const { wrapper, changes, input } = render({
            modelValue: ['warranty', 'tubeless', 'rush'],
            max: 3,
        });
        expect(input().attributes('readonly')).toBeDefined();
        expect(input().attributes('placeholder')).toBe('Tags: 3 of 3');
        await type(wrapper, 'more', 'Enter');
        expect(changes).toEqual([]);
        await removeButtons(wrapper)[0]!.trigger('click');
        expect(changes.at(-1)).toEqual(['tubeless', 'rush']);
    });

    it('announces an addition and a removal', async () => {
        const { wrapper } = render();
        await type(wrapper, 'warranty', 'Enter');
        await nextTick();
        expect(wrapper.get('[role="status"]').text()).toBe('Tag warranty added');
        await wrapper.get('[data-slot="tag-input-input"]').trigger('keydown', { key: 'Backspace' });
        await nextTick();
        await nextTick();
        expect(wrapper.get('[role="status"]').text()).toBe('Tag warranty removed');
    });

    it('names the chip list with its label and count', () => {
        const { wrapper } = render({ modelValue: ['warranty', 'e-bike'] });
        const list = wrapper.get('[data-slot="tag-input-chips"]');
        expect(document.getElementById(list.attributes('aria-labelledby')!)?.textContent).toBe(
            'Tags: 2',
        );
    });

    it('is a combobox only with suggestions', () => {
        const plain = render();
        expect(plain.input().attributes('role')).toBeUndefined();
        expect(plain.input().attributes('aria-expanded')).toBeUndefined();
        const offered = render({ suggestions: [{ value: 'wheel-true', label: 'wheel-true' }] });
        expect(offered.input().attributes('role')).toBe('combobox');
        expect(offered.input().attributes('aria-expanded')).toBe('false');
    });

    it("keeps typed text a string under a consumer's type, which it writes over", async () => {
        const { wrapper, changes, input } = render({
            type: 'number',
            suggestions: [{ value: '12-speed', label: '12-speed' }],
        });
        expect(input().attributes('type')).toBe('text');
        await type(wrapper, '12', 'Enter');
        expect(changes.at(-1)).toEqual(['12']);
    });

    const suggestions = [
        { value: 'wheel-true', label: 'wheel-true' },
        { value: 'wheel-build', label: 'wheel-build' },
        { value: 'warranty', label: 'warranty' },
    ];

    it('highlights no suggestion until an arrow, so Enter commits the typed text', async () => {
        const { wrapper, changes, input } = render({ suggestions });
        await type(wrapper, 'wh');
        expect(input().attributes('aria-expanded')).toBe('true');
        expect(wrapper.findAll('[data-slot="tag-input-suggestion"]')).toHaveLength(2);
        expect(wrapper.find('[data-slot="tag-input-suggestion"][data-active]').exists()).toBe(
            false,
        );
        expect(wrapper.get('[data-slot="tag-input-panel"]').text()).toContain(
            'Enter adds "wh" as typed; ↓ picks a suggestion.',
        );
        await input().trigger('keydown', { key: 'Enter' });
        expect(changes.at(-1)).toEqual(['wh']);
    });

    it("commits a chosen suggestion's value", async () => {
        const { wrapper, changes, input } = render({ suggestions });
        await type(wrapper, 'wh', 'ArrowDown');
        expect(input().attributes('aria-activedescendant')).toBe(
            wrapper.get('[data-slot="tag-input-suggestion"][data-active]').attributes('id'),
        );
        await input().trigger('keydown', { key: 'ArrowDown' });
        await input().trigger('keydown', { key: 'Enter' });
        expect(changes.at(-1)).toEqual(['wheel-build']);
        expect(input().element.value).toBe('');
        expect(input().attributes('aria-expanded')).toBe('false');
    });

    it('chooses a suggestion by pointer, and offers no tag that is already there', async () => {
        const { wrapper, changes } = render({ suggestions, modelValue: ['warranty'] });
        await type(wrapper, 'w');
        const rows = wrapper.findAll('[data-slot="tag-input-suggestion"]');
        expect(rows.map((row) => row.text())).toEqual(['wheel-true', 'wheel-build']);
        await rows[0]!.trigger('click');
        expect(changes.at(-1)).toEqual(['warranty', 'wheel-true']);
    });

    it('closes the panel on Escape and leaves a closed Escape alone', async () => {
        const { wrapper, input } = render({ suggestions });
        await type(wrapper, 'wh');
        const open = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        input().element.dispatchEvent(open);
        await nextTick();
        expect(open.defaultPrevented).toBe(true);
        expect(input().attributes('aria-expanded')).toBe('false');
        const closed = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        input().element.dispatchEvent(closed);
        expect(closed.defaultPrevented).toBe(false);
    });

    it('emits search with serverFilter and draws the loading line', async () => {
        vi.useFakeTimers();
        const { wrapper } = render({ suggestions: [], serverFilter: true, loading: true });
        await type(wrapper, 'wh');
        expect(wrapper.get('[data-slot="tag-input-panel"]').text()).toContain('Loading');
        vi.advanceTimersByTime(250);
        const host = wrapper.findComponent(TagInput);
        expect(host.emitted('search')?.at(-1)).toEqual(['wh']);
    });

    it('reports no search for the old term after a paste commits it inside the window', async () => {
        vi.useFakeTimers();
        const { wrapper, changes } = render({ suggestions: [], serverFilter: true });
        await type(wrapper, 'wh');
        await paste(wrapper, 'eel,brake-pads,');
        vi.advanceTimersByTime(250);
        expect(changes.at(-1)).toEqual(['wheel', 'brake-pads']);
        expect(wrapper.findComponent(TagInput).emitted('search')).toBeUndefined();
    });

    it('reports no search for the old term after a paste leaves a refused part', async () => {
        vi.useFakeTimers();
        const { wrapper, changes, input } = render({
            suggestions: [],
            serverFilter: true,
            validate,
        });
        await type(wrapper, 'wh');
        await paste(wrapper, 'eel,Brake');
        await nextTick();
        vi.advanceTimersByTime(250);
        expect(changes.at(-1)).toEqual(['wheel']);
        expect(input().element.value).toBe('Brake');
        expect(wrapper.findComponent(TagInput).emitted('search')).toBeUndefined();
    });

    it('takes everything out of use when disabled, and draws static chips when read only', async () => {
        const off = render({ modelValue: ['warranty'], disabled: true });
        expect(off.input().attributes('disabled')).toBeDefined();
        expect(removeButtons(off.wrapper)).toHaveLength(0);
        expect(off.wrapper.get('[data-slot="tag-input-box"]').classes()).toContain('opacity-50');
        const still = render({ modelValue: ['warranty'], readonly: true });
        expect(removeButtons(still.wrapper)).toHaveLength(0);
        expect(still.input().attributes('readonly')).toBeDefined();
        expect(still.wrapper.get('[data-slot="tag-input-box"]').classes()).toContain(
            'border-dashed',
        );
        await type(still.wrapper, 'more', 'Enter');
        expect(still.changes).toEqual([]);
    });

    it('binds a form field attrs', () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        FormField,
                        { label: 'Job tags', error: 'Something is wrong.', required: true },
                        {
                            default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                                h(TagInput, { ...attrs, modelValue: [], class: 'w-64' }),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        const input = wrapper.get('[data-slot="tag-input-input"]');
        const label = wrapper.get('[data-slot="label"]');
        expect(input.attributes('aria-labelledby')).toBe(label.attributes('id'));
        expect(input.attributes('id')).toBeTruthy();
        expect(input.attributes('aria-invalid')).toBe('true');
        expect(input.attributes('aria-required')).toBe('true');
        expect(input.attributes('aria-describedby')).toBeTruthy();
        expect(wrapper.get('[data-slot="tag-input-box"]').attributes('aria-invalid')).toBe('true');
        expect(wrapper.get('[data-slot="tag-input"]').classes()).toContain('w-64');
    });

    it('draws no ring under reduced motion: the mark is behind motion-safe', async () => {
        const { wrapper } = render({ modelValue: ['warranty'] });
        await type(wrapper, 'warranty', 'Enter');
        const chip = wrapper.findAll('[data-slot="tag-input-chips"] li')[0]!.element
            .firstElementChild!;
        const ringClasses = chip.className.split(' ').filter((c) => c.includes('ring'));
        expect(ringClasses.length).toBeGreaterThan(0);
        expect(ringClasses.every((c) => c.startsWith('motion-safe:'))).toBe(true);
    });

    it("runs a consumer's keydown first", async () => {
        const seen: boolean[] = [];
        const { wrapper } = render({
            onKeydown: (event: KeyboardEvent) => seen.push(event.defaultPrevented),
        });
        await type(wrapper, 'warranty', 'Enter');
        expect(seen).toEqual([false]);
    });

    describe('after the review', () => {
        const wait = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));

        async function press(el: Element, key: string, init: KeyboardEventInit = {}) {
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            el.dispatchEvent(event);
            await nextTick();
            await nextTick();
            return event;
        }

        async function compose(el: HTMLInputElement, text: string) {
            el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
            el.value = text;
            el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
            await nextTick();
        }

        it('splits and commits nothing while an input method composes', async () => {
            const { wrapper, changes, input } = render({ separators: [',', '、'] });
            const el = input().element;
            await compose(el, 'brakes、wh');
            expect(changes).toEqual([]);
            expect((await press(el, 'Enter', { isComposing: true })).defaultPrevented).toBe(false);
            expect((await press(el, ',', { isComposing: true })).defaultPrevented).toBe(false);
            expect((await press(el, 'Enter', { keyCode: 229 })).defaultPrevented).toBe(false);
            expect(changes).toEqual([]);
            el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
            await nextTick();
            expect(changes).toEqual([['brakes']]);
            expect(el.value).toBe('wh');
            expect(wrapper.find('[data-slot="tag-input-status"]').exists()).toBe(false);
        });

        it('ignores the Enter that Safari sends in the task of a compositionend', async () => {
            const { changes, input } = render();
            const el = input().element;
            await compose(el, 'ブレーキ');
            el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
            el.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
            );
            await nextTick();
            expect(changes).toEqual([]);
            await wait();
            await press(el, 'Enter');
            expect(changes).toEqual([['ブレーキ']]);
        });

        it('focuses the next removable tag after a removal, past a locked one', async () => {
            const isLocked = (tag: string) => tag === 'booked-online';
            const first = render({ modelValue: ['booked-online', 'warranty', 'e-bike'], isLocked });
            await removeButtons(first.wrapper)[0]!.trigger('click');
            await nextTick();
            await nextTick();
            expect(first.changes.at(-1)).toEqual(['booked-online', 'e-bike']);
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag e-bike');

            const second = render({ modelValue: ['booked-online', 'a', 'b', 'c'], isLocked });
            await removeButtons(second.wrapper)[0]!.trigger('click');
            await nextTick();
            await nextTick();
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag b');

            const last = render({ modelValue: ['a', 'booked-online', 'b'], isLocked });
            await removeButtons(last.wrapper)[1]!.trigger('click');
            await nextTick();
            await nextTick();
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag a');
        });

        it('announces one duplicate or refused tag that arrives by input as a key does', async () => {
            const { wrapper, changes, refusals, input } = render({
                modelValue: ['warranty'],
                validate,
            });
            await type(wrapper, 'warranty,');
            await nextTick();
            expect(changes).toEqual([]);
            expect(input().element.value).toBe('warranty');
            expect(wrapper.get('[role="status"]').text()).toBe('warranty is already a tag.');
            await type(wrapper, 'Rush!,');
            await nextTick();
            expect(refusals.at(-1)).toBe('Tags take lowercase letters, digits and dashes.');
            expect(wrapper.get('[role="status"]').text()).not.toContain('refused');
        });

        it('leaves an empty Enter and a chord to the form, and takes Enter with text', async () => {
            const { wrapper, changes, input } = render();
            const el = input().element;
            expect((await press(el, 'Enter')).defaultPrevented).toBe(false);
            await type(wrapper, 'warranty');
            expect((await press(el, 'Enter', { metaKey: true })).defaultPrevented).toBe(false);
            expect((await press(el, 'Enter', { ctrlKey: true })).defaultPrevented).toBe(false);
            expect(changes).toEqual([]);
            expect((await press(el, 'Enter')).defaultPrevented).toBe(true);
            expect(changes).toEqual([['warranty']]);
            expect((await press(el, 'Enter', { repeat: true })).defaultPrevented).toBe(true);
            expect(changes).toHaveLength(1);
        });

        it('leaves Enter to the form when read only and at max alike', async () => {
            const still = render({ modelValue: ['warranty'], readonly: true });
            expect((await press(still.input().element, 'Enter')).defaultPrevented).toBe(false);
            const full = render({ modelValue: ['warranty'], max: 1 });
            expect((await press(full.input().element, 'Enter')).defaultPrevented).toBe(false);
        });

        it('takes no separator pressed with Ctrl or Meta, but takes one typed with AltGr', async () => {
            const { wrapper, changes, input } = render();
            await type(wrapper, 'warranty');
            const el = input().element;
            expect((await press(el, ',', { metaKey: true })).defaultPrevented).toBe(false);
            expect((await press(el, ',', { ctrlKey: true })).defaultPrevented).toBe(false);
            expect(changes).toEqual([]);
            await press(el, ',', { ctrlKey: true, altKey: true });
            expect(changes).toEqual([['warranty']]);
        });

        it('removes one tag per press of a held Backspace', async () => {
            const { changes, input } = render({ modelValue: ['a', 'b', 'c'] });
            const el = input().element;
            await press(el, 'Backspace');
            await press(el, 'Backspace', { repeat: true });
            await press(el, 'Backspace', { repeat: true });
            expect(changes).toEqual([['a', 'b']]);
        });

        it('reads a 20 000-line paste quickly and adds at most 200 of it, saying so', async () => {
            const { wrapper, changes } = render({ modelValue: ['part-0'] });
            const lines = Array.from({ length: 20_000 }, (_, i) => `part-${i}`).join('\n');
            const start = performance.now();
            await paste(wrapper, lines);
            // Measured on an idle machine in well under a tenth of this bound.
            expect(performance.now() - start).toBeLessThan(2000);
            expect(changes.at(-1)).toHaveLength(201);
            await nextTick();
            expect(wrapper.get('[role="status"]').text()).toBe(
                'Tags added: 200, refused: 1. 19799 more not read: one paste adds at most 200.',
            );
        });

        it('keeps the duplicate mark on the tag it points at when the value changes', async () => {
            const { wrapper, model } = render({ modelValue: ['warranty', 'e-bike'] });
            await type(wrapper, 'warranty', 'Enter');
            model.value = ['e-bike'];
            await nextTick();
            const chip = wrapper.findAll('[data-slot="tag-input-chips"] li')[0]!.element
                .firstElementChild!;
            expect(chip.className).not.toContain('motion-safe:ring-warning');
        });

        it('closes the panel and keeps a Dialog open on one Escape, and closes it on the next', async () => {
            const open = ref(true);
            const Host = defineComponent({
                setup() {
                    const value = ref<string[]>([]);
                    return () =>
                        h(
                            Dialog,
                            {
                                open: open.value,
                                title: 'Job',
                                'onUpdate:open': (next: boolean) => (open.value = next),
                            },
                            () =>
                                h(TagInput, {
                                    modelValue: value.value,
                                    suggestions,
                                    'onUpdate:modelValue': (next: string[]) => (value.value = next),
                                }),
                        );
                },
            });
            mounted.push(mount(Host, { attachTo: document.body }));
            await wait(20);
            const el = document.querySelector<HTMLInputElement>('[data-slot="tag-input-input"]')!;
            el.value = 'wh';
            el.dispatchEvent(new Event('input', { bubbles: true }));
            await nextTick();
            expect(el.getAttribute('aria-expanded')).toBe('true');
            await press(el, 'Escape');
            await wait(20);
            expect(el.getAttribute('aria-expanded')).toBe('false');
            expect(open.value).toBe(true);
            await press(el, 'Escape');
            await wait(20);
            expect(open.value).toBe(false);
        });

        it('closes the panel when ArrowLeft leaves the input for a chip', async () => {
            const { wrapper, input } = render({ modelValue: ['warranty'], suggestions });
            const el = input().element;
            await press(el, 'ArrowDown');
            expect(el.getAttribute('aria-expanded')).toBe('true');
            await press(el, 'ArrowLeft');
            expect(document.activeElement).toBe(removeButtons(wrapper)[0]!.element);
            expect(el.getAttribute('aria-expanded')).toBe('false');
        });

        it('closes the panel from a chip on one Escape inside a Dialog, and the dialog next', async () => {
            const open = ref(true);
            const Host = defineComponent({
                setup() {
                    const value = ref<string[]>(['warranty']);
                    return () =>
                        h(
                            Dialog,
                            {
                                open: open.value,
                                title: 'Job',
                                'onUpdate:open': (next: boolean) => (open.value = next),
                            },
                            () =>
                                h(TagInput, {
                                    modelValue: value.value,
                                    suggestions,
                                    'onUpdate:modelValue': (next: string[]) => (value.value = next),
                                }),
                        );
                },
            });
            mounted.push(mount(Host, { attachTo: document.body }));
            await wait(20);
            const el = document.querySelector<HTMLInputElement>('[data-slot="tag-input-input"]')!;
            await press(el, 'ArrowDown');
            expect(el.getAttribute('aria-expanded')).toBe('true');
            const chip = document.querySelector<HTMLButtonElement>(
                '[data-slot="tag-input-chips"] li button',
            )!;
            chip.focus();
            await press(chip, 'Escape');
            await wait(20);
            expect(el.getAttribute('aria-expanded')).toBe('false');
            expect(open.value).toBe(true);
            await press(chip, 'Escape');
            await wait(20);
            expect(open.value).toBe(false);
        });

        it('cancels the repeats of the Enter that adds the last allowed tag, so it never submits', async () => {
            let submitted = 0;
            const Host = defineComponent({
                setup() {
                    const value = ref<string[]>(['warranty']);
                    // The browser's implicit submission: an Enter nobody cancelled submits.
                    const onKeydown = (event: KeyboardEvent) => {
                        if (event.key === 'Enter' && !event.defaultPrevented) submitted++;
                    };
                    return () =>
                        h('form', { onSubmit: (e: Event) => e.preventDefault(), onKeydown }, [
                            h(TagInput, {
                                modelValue: value.value,
                                max: 2,
                                'onUpdate:modelValue': (next: string[]) => (value.value = next),
                            }),
                        ]);
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await type(wrapper, 'brakes');
            const el = wrapper.get<HTMLInputElement>('[data-slot="tag-input-input"]').element;
            expect((await press(el, 'Enter')).defaultPrevented).toBe(true);
            expect(wrapper.findAll('[data-slot="tag-input-chips"] li')).toHaveLength(2);
            expect((await press(el, 'Enter', { repeat: true })).defaultPrevented).toBe(true);
            expect((await press(el, 'Enter', { repeat: true })).defaultPrevented).toBe(true);
            expect(submitted).toBe(0);
        });
    });
    describe('commitOnTab', () => {
        const wait = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));
        const benchRule = (tag: string) =>
            tag === 'wheel-true' ? 'That job is not on this bench.' : undefined;

        async function press(el: Element, key: string, init: KeyboardEventInit = {}) {
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            el.dispatchEvent(event);
            await nextTick();
            await nextTick();
            return event;
        }

        const panel = (wrapper: VueWrapper) => wrapper.find('[data-slot="tag-input-panel"]');

        it('is off by default: Tab closes the panel and commits nothing', async () => {
            const { wrapper, changes, input } = render({ suggestions });
            await type(wrapper, 'wh', 'ArrowDown');
            expect(panel(wrapper).exists()).toBe(true);
            const tab = await press(input().element, 'Tab');
            expect(tab.defaultPrevented).toBe(false);
            expect(changes).toEqual([]);
            expect(panel(wrapper).exists()).toBe(false);
            expect(input().element.value).toBe('wh');
        });

        it('chooses the highlighted suggestion, as Enter does, and keeps focus', async () => {
            const { wrapper, changes, input } = render({ suggestions, commitOnTab: true });
            await type(wrapper, 'wh', 'ArrowDown');
            await input().trigger('keydown', { key: 'ArrowDown' });
            const tab = await press(input().element, 'Tab');
            expect(tab.defaultPrevented).toBe(true);
            expect(changes).toEqual([['wheel-build']]);
            expect(input().element.value).toBe('');
            expect(panel(wrapper).exists()).toBe(false);
        });

        it('commits the typed text, as Enter does, with no suggestion highlighted', async () => {
            const { wrapper, changes, input } = render({
                suggestions,
                commitOnTab: true,
                validate,
                normalise: (tag: string) => tag.toLowerCase(),
            });
            await type(wrapper, ' Wh ');
            expect(panel(wrapper).exists()).toBe(true);
            const tab = await press(input().element, 'Tab');
            expect(tab.defaultPrevented).toBe(true);
            expect(changes).toEqual([['wh']]);
            expect(input().element.value).toBe('');
            expect(panel(wrapper).exists()).toBe(false);
            expect(wrapper.get('[role="status"]').text()).toBe('Tag wh added');
        });

        it('lets Tab move on when nothing was added, and still says why', async () => {
            vi.useFakeTimers();
            const { wrapper, changes, refusals, input } = render({
                modelValue: ['warranty'],
                commitOnTab: true,
                validate,
            });
            const el = input().element;
            expect((await press(el, 'Tab')).defaultPrevented).toBe(false);
            await type(wrapper, 'Rush!');
            expect((await press(el, 'Tab')).defaultPrevented).toBe(false);
            expect(refusals).toEqual(['Tags take lowercase letters, digits and dashes.']);
            expect(el.value).toBe('Rush!');
            await type(wrapper, 'warranty');
            expect((await press(el, 'Tab')).defaultPrevented).toBe(false);
            expect(wrapper.get('[data-slot="tag-input-status"]').text()).toBe(
                'warranty is already a tag.',
            );
            const chip = wrapper.findAll('[data-slot="tag-input-chips"] li')[0]!.element
                .firstElementChild!;
            expect(chip.className).toContain('motion-safe:ring-warning');
            expect(el.value).toBe('warranty');
            expect(changes).toEqual([]);
        });

        it('lets Tab move on when the field is read only, disabled or full', async () => {
            for (const props of [{ readonly: true }, { disabled: true }, { max: 1 }]) {
                const { wrapper, changes, input } = render({
                    modelValue: ['warranty'],
                    commitOnTab: true,
                    ...props,
                });
                await type(wrapper, 'brakes');
                expect((await press(input().element, 'Tab')).defaultPrevented).toBe(false);
                expect(changes).toEqual([]);
            }
        });

        it('cancels only the Tab that added: the field full after it lets the next one go', async () => {
            const { wrapper, changes, input } = render({ commitOnTab: true, max: 1 });
            await type(wrapper, 'brakes');
            expect((await press(input().element, 'Tab')).defaultPrevented).toBe(true);
            expect(changes).toEqual([['brakes']]);
            expect((await press(input().element, 'Tab')).defaultPrevented).toBe(false);
        });

        it('takes no repeat, no modified Tab and no Tab while an input method composes', async () => {
            const { wrapper, changes, input } = render({ commitOnTab: true });
            await type(wrapper, 'brakes');
            const el = input().element;
            for (const init of [
                { repeat: true },
                { shiftKey: true },
                { ctrlKey: true },
                { metaKey: true },
                { altKey: true },
                { isComposing: true },
                { keyCode: 229 },
            ]) {
                expect((await press(el, 'Tab', init)).defaultPrevented).toBe(false);
            }
            expect(changes).toEqual([]);
            expect(el.value).toBe('brakes');
            el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
            expect((await press(el, 'Tab')).defaultPrevented).toBe(false);
            expect(changes).toEqual([]);
            await wait();
            expect((await press(el, 'Tab')).defaultPrevented).toBe(true);
            expect(changes).toEqual([['brakes']]);
        });

        it('keeps focus with commitOnBlur when the Tab added, and judges once when it did not', async () => {
            const { wrapper, changes, refusals, input } = render({
                suggestions,
                commitOnTab: true,
                commitOnBlur: true,
                validate: benchRule,
            });
            const el = input().element;
            await type(wrapper, 'brakes');
            expect((await press(el, 'Tab')).defaultPrevented).toBe(true);
            expect(changes).toEqual([['brakes']]);

            // A refused row: the blur that follows in the same keystroke commits nothing more.
            await type(wrapper, 'wh', 'ArrowDown');
            expect((await press(el, 'Tab')).defaultPrevented).toBe(false);
            await input().trigger('blur');
            expect(refusals).toEqual(['That job is not on this bench.']);
            expect(changes).toEqual([['brakes']]);
            expect(el.value).toBe('wh');

            // A later blur, in a keystroke of its own, follows its own rule again.
            await wait();
            await input().trigger('blur');
            expect(changes.at(-1)).toEqual(['brakes', 'wh']);
        });

        it('refuses once in a keystroke whose Tab and blur both judge the text', async () => {
            const { wrapper, refusals, input } = render({
                commitOnTab: true,
                commitOnBlur: true,
                validate,
            });
            await type(wrapper, 'Rush!');
            const watched: string[] = [];
            const live = wrapper.get('[role="status"]').element;
            const observer = new MutationObserver(() => {
                if (live.textContent) watched.push(live.textContent);
            });
            observer.observe(live, { childList: true, characterData: true, subtree: true });
            expect((await press(input().element, 'Tab')).defaultPrevented).toBe(false);
            await input().trigger('blur');
            expect(refusals).toEqual(['Tags take lowercase letters, digits and dashes.']);
            await type(wrapper, 'warranty', 'Enter');
            await nextTick();
            await type(wrapper, 'warranty');
            await press(input().element, 'Tab');
            await input().trigger('blur');
            await nextTick();
            await nextTick();
            observer.disconnect();
            expect(watched.filter((said) => said === 'warranty is already a tag.')).toHaveLength(1);
        });

        it("runs a consumer's keydown first", async () => {
            const seen: boolean[] = [];
            const { wrapper, input } = render({
                commitOnTab: true,
                onKeydown: (event: KeyboardEvent) => seen.push(event.defaultPrevented),
            });
            await type(wrapper, 'brakes');
            const tab = await press(input().element, 'Tab');
            expect(seen).toEqual([false]);
            expect(tab.defaultPrevented).toBe(true);
        });
    });
});

describe('TagInput types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, role or autocomplete, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof TagInput>['$props']>[] = [
            // @ts-expect-error — the input writes its own `type`
            { type: 'submit' },
            // @ts-expect-error — the input writes its own `role`
            { role: 'textbox' },
            // @ts-expect-error — the input writes its own `autocomplete`
            { autocomplete: 'on' },
        ];
        expect(written).toHaveLength(3);
    });
});
