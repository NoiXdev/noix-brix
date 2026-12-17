import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import TagInput from './TagInput.vue';

const mounted: VueWrapper[] = [];
afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
});

function deferred<T = void>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

/** Settles a commit's promise and lets the field and its announcement catch up. */
async function settle(run: () => void) {
    run();
    await flushPromises();
    await nextTick();
    await nextTick();
}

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
    const box = () => wrapper.get('[data-slot="tag-input-box"]');
    const removeButtons = () =>
        wrapper.findAll<HTMLButtonElement>('[data-slot="tag-input-chips"] li button');
    const live = () => wrapper.get('[role="status"]');
    const busySpinner = () => wrapper.find('[data-slot="tag-input-busy"] [data-slot="spinner"]');
    return { wrapper, changes, refusals, input, box, removeButtons, live, busySpinner };
}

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

function keydown(wrapper: VueWrapper, key: string): boolean {
    const input = wrapper.get('[data-slot="tag-input-input"]').element;
    return input.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
}

describe('TagInput with commit', () => {
    it('is not busy without commit', async () => {
        const { wrapper, input, box, busySpinner, changes } = render({ modelValue: ['rush'] });
        await type(wrapper, 'tubeless', 'Enter');
        expect(changes).toEqual([['rush', 'tubeless']]);
        expect(box().attributes('aria-busy')).toBeUndefined();
        expect(input().element.readOnly).toBe(false);
        expect(busySpinner().exists()).toBe(false);
    });

    it('behaves as today with a commit that returns no promise, telling it the change', async () => {
        const commit = vi.fn();
        const { wrapper, input, box, live, changes, removeButtons } = render({
            modelValue: ['rush'],
            commit,
        });
        await type(wrapper, 'tubeless', 'Enter');
        expect(commit).toHaveBeenCalledWith(['rush', 'tubeless'], {
            added: ['tubeless'],
            removed: [],
        });
        expect(changes).toEqual([['rush', 'tubeless']]);
        expect(input().element.value).toBe('');
        expect(box().attributes('aria-busy')).toBeUndefined();
        await nextTick();
        expect(live().text()).toBe('Tag tubeless added');
        await removeButtons()[0]!.trigger('click');
        expect(commit).toHaveBeenLastCalledWith(['tubeless'], { added: [], removed: ['rush'] });
        expect(changes.at(-1)).toEqual(['tubeless']);
    });

    it('does not call commit for a change the field refuses itself', async () => {
        const commit = vi.fn();
        const { wrapper } = render({
            modelValue: ['rush'],
            commit,
            validate: (tag: string) => (tag === 'bad' ? 'No.' : undefined),
        });
        await type(wrapper, 'bad', 'Enter');
        await type(wrapper, 'RUSH', 'Enter');
        expect(commit).not.toHaveBeenCalled();
    });

    it('is busy while a commit waits, keeps the text and ignores every other commit', async () => {
        const write = deferred();
        const commit = vi.fn(() => write.promise);
        const { wrapper, input, box, busySpinner, changes, removeButtons } = render({
            modelValue: ['rush'],
            commit,
            commitOnBlur: true,
            suggestions: [{ value: 'tubes', label: 'tubes' }],
        });
        await type(wrapper, 'tubeless', 'Enter');
        expect(commit).toHaveBeenCalledTimes(1);
        expect(box().attributes('aria-busy')).toBe('true');
        expect(input().element.readOnly).toBe(true);
        expect(input().element.value).toBe('tubeless');
        expect(busySpinner().exists()).toBe(true);
        expect(box().classes()).not.toContain('opacity-50');
        expect(wrapper.find('[data-slot="tag-input-panel"]').exists()).toBe(false);
        expect(changes).toEqual([]);

        expect(keydown(wrapper, 'Enter')).toBe(false);
        keydown(wrapper, ',');
        await paste(wrapper, 'a,b');
        await input().trigger('blur');
        await removeButtons()[0]!.trigger('click');
        keydown(wrapper, 'ArrowDown');
        await nextTick();
        expect(wrapper.find('[data-slot="tag-input-panel"]').exists()).toBe(false);
        expect(commit).toHaveBeenCalledTimes(1);
        expect(changes).toEqual([]);
        expect(input().element.value).toBe('tubeless');
    });

    it('reports the value once, clears the text and announces it when the commit resolves', async () => {
        const write = deferred();
        const { wrapper, input, box, live, busySpinner, changes } = render({
            modelValue: ['rush'],
            commit: () => write.promise,
        });
        await type(wrapper, 'tubeless', 'Enter');
        await settle(() => write.resolve());
        expect(changes).toEqual([['rush', 'tubeless']]);
        expect(input().element.value).toBe('');
        expect(input().element.readOnly).toBe(false);
        expect(box().attributes('aria-busy')).toBeUndefined();
        expect(busySpinner().exists()).toBe(false);
        expect(live().text()).toBe('Tag tubeless added');
    });

    it('keeps everything and refuses with the error when the commit rejects', async () => {
        const write = deferred();
        const { wrapper, input, box, live, changes, refusals } = render({
            modelValue: ['rush'],
            commit: () => write.promise,
        });
        await type(wrapper, 'tubeless', 'Enter');
        await settle(() => write.reject(new Error('Someone changed the tags.')));
        expect(changes).toEqual([]);
        expect(input().element.value).toBe('tubeless');
        expect(refusals).toEqual(['Someone changed the tags.']);
        expect(live().text()).toBe('Tag tubeless was not added');
        expect(box().attributes('aria-invalid')).toBe('true');
        expect(box().attributes('aria-busy')).toBeUndefined();
        await type(wrapper, 'tubeless-x');
        expect(refusals.at(-1)).toBeNull();
        expect(box().attributes('aria-invalid')).toBeUndefined();
    });

    it('refuses with the string a commit resolves with, else with the words it announces', async () => {
        const first = deferred<string | void>();
        const second = deferred();
        const writes = [first.promise, second.promise];
        const { wrapper, input, changes, refusals } = render({
            modelValue: ['rush'],
            commit: () => writes.shift()!,
        });
        await type(wrapper, 'tubeless', 'Enter');
        await settle(() => first.resolve('No room for more tags.'));
        expect(refusals.at(-1)).toBe('No room for more tags.');
        await type(wrapper, 'tubeless', 'Enter');
        await settle(() => second.reject('nope'));
        expect(refusals.at(-1)).toBe('Tag tubeless was not added');
        expect(changes).toEqual([]);
        expect(input().element.value).toBe('tubeless');
    });

    it('keeps a chip being removed, with a spinner, until the commit says', async () => {
        const write = deferred();
        const { wrapper, input, live, removeButtons, changes } = render({
            modelValue: ['brakes', 'rush', 'warranty'],
            commit: () => write.promise,
        });
        removeButtons()[1]!.element.focus();
        await removeButtons()[1]!.trigger('click');
        expect(removeButtons()).toHaveLength(3);
        const busy = removeButtons()[1]!;
        expect(busy.attributes('aria-disabled')).toBe('true');
        expect(busy.find('[data-slot="spinner"]').exists()).toBe(true);
        expect(document.activeElement).toBe(busy.element);
        expect(input().element.readOnly).toBe(true);
        expect(wrapper.find('[data-slot="tag-input-busy"]').exists()).toBe(false);
        await settle(() => write.resolve());
        expect(changes).toEqual([['brakes', 'warranty']]);
        expect(live().text()).toBe('Tag rush removed');
        expect(document.activeElement).toBe(removeButtons()[1]!.element);
        expect(removeButtons()[1]!.attributes('aria-label')).toBe('Remove tag warranty');
    });

    it('puts a chip whose removal was refused back, with focus on its remove button', async () => {
        const write = deferred();
        const { box, live, removeButtons, changes, refusals } = render({
            modelValue: ['brakes', 'rush'],
            commit: () => write.promise,
        });
        await removeButtons()[1]!.trigger('click');
        await settle(() => write.reject(new Error('Locked by the shop.')));
        expect(changes).toEqual([]);
        expect(removeButtons()).toHaveLength(2);
        expect(removeButtons()[1]!.attributes('aria-disabled')).toBeUndefined();
        expect(document.activeElement).toBe(removeButtons()[1]!.element);
        expect(refusals.at(-1)).toBe('Locked by the shop.');
        expect(live().text()).toBe('Tag rush was not removed');
        expect(box().attributes('aria-invalid')).toBe('true');
    });

    it('waits for a removal by Backspace too', async () => {
        const write = deferred();
        const { wrapper, removeButtons, changes } = render({
            modelValue: ['brakes', 'rush'],
            commit: () => write.promise,
        });
        keydown(wrapper, 'Backspace');
        await nextTick();
        expect(removeButtons()[1]!.attributes('aria-disabled')).toBe('true');
        keydown(wrapper, 'Backspace');
        await settle(() => write.resolve());
        expect(changes).toEqual([['brakes']]);
    });

    it('waits for a split paste, and leaves the input as it was when it is refused', async () => {
        const first = deferred();
        const second = deferred();
        const writes = [first.promise, second.promise];
        const commit = vi.fn(() => writes.shift()!);
        const { wrapper, input, live, changes } = render({ modelValue: ['rush'], commit });
        await type(wrapper, 'ab');
        await paste(wrapper, 'c,dd,RUSH');
        expect(commit).toHaveBeenCalledWith(['rush', 'abc', 'dd'], {
            added: ['abc', 'dd'],
            removed: [],
        });
        expect(input().element.value).toBe('ab');
        await settle(() => first.reject(new Error('down')));
        expect(changes).toEqual([]);
        expect(input().element.value).toBe('ab');
        expect(live().text()).toBe('The tags were not saved');
        await paste(wrapper, 'c,dd,RUSH');
        await settle(() => second.resolve());
        expect(changes).toEqual([['rush', 'abc', 'dd']]);
        expect(input().element.value).toBe('RUSH');
        expect(live().text()).toBe('Tags added: 2, refused: 1');
    });

    it('keeps text that arrived with a separator while its commit waits', async () => {
        const write = deferred();
        const { wrapper, input, changes } = render({ commit: () => write.promise });
        await type(wrapper, 'tubeless,');
        expect(input().element.value).toBe('tubeless');
        await settle(() => write.resolve());
        expect(changes).toEqual([['tubeless']]);
        expect(input().element.value).toBe('');
    });

    it('lets Tab move on while a commit it started waits, and still reports it', async () => {
        const write = deferred();
        const { wrapper, input, changes } = render({
            commitOnTab: true,
            commit: () => write.promise,
        });
        await type(wrapper, 'tubeless');
        expect(keydown(wrapper, 'Tab')).toBe(true);
        await input().trigger('blur');
        expect(keydown(wrapper, 'Tab')).toBe(true);
        await settle(() => write.resolve());
        expect(changes).toEqual([['tubeless']]);
    });

    it('ignores a result that arrives after it is gone', async () => {
        const write = deferred();
        const { wrapper, changes, refusals } = render({ commit: () => write.promise });
        await type(wrapper, 'tubeless', 'Enter');
        mounted.pop()?.unmount();
        await settle(() => write.resolve());
        expect(changes).toEqual([]);
        expect(refusals).toEqual([]);
    });

    it('clears the refusal when a retry of an addition succeeds', async () => {
        const first = deferred();
        const second = deferred();
        const writes = [first.promise, second.promise];
        const { wrapper, input, box, changes, refusals } = render({
            commit: () => writes.shift()!,
        });
        await type(wrapper, 'tubeless', 'Enter');
        await settle(() => first.reject(new Error('Try again.')));
        expect(box().attributes('aria-invalid')).toBe('true');
        keydown(wrapper, 'Enter');
        await settle(() => second.resolve());
        expect(changes).toEqual([['tubeless']]);
        expect(refusals.at(-1)).toBeNull();
        expect(box().attributes('aria-invalid')).toBeUndefined();
        expect(input().attributes('aria-invalid')).toBeUndefined();
    });

    it('clears the refusal when a retry of a removal succeeds', async () => {
        const first = deferred();
        const second = deferred();
        const writes = [first.promise, second.promise];
        const { box, removeButtons, changes, refusals } = render({
            modelValue: ['brakes', 'rush'],
            commit: () => writes.shift()!,
        });
        await removeButtons()[1]!.trigger('click');
        await settle(() => first.reject(new Error('Try again.')));
        await removeButtons()[1]!.trigger('click');
        await settle(() => second.resolve());
        expect(changes).toEqual([['brakes']]);
        expect(refusals.at(-1)).toBeNull();
        expect(box().attributes('aria-invalid')).toBeUndefined();
    });

    it('keeps a refusal of validate when an unrelated commit resolves', async () => {
        const write = deferred();
        const { wrapper, input, box, removeButtons, changes, refusals } = render({
            modelValue: ['brakes', 'rush'],
            validate: (tag: string) => (tag.length > 6 ? 'Too long.' : undefined),
            commit: () => write.promise,
        });
        await type(wrapper, 'tubeless', 'Enter');
        expect(refusals).toEqual(['Too long.']);
        await removeButtons()[1]!.trigger('click');
        await settle(() => write.resolve());
        expect(changes).toEqual([['brakes']]);
        expect(refusals).toEqual(['Too long.']);
        expect(box().attributes('aria-invalid')).toBe('true');
        expect(input().element.value).toBe('tubeless');
    });

    it('refuses at once when commit throws, and is not left busy', async () => {
        const { wrapper, input, box, live, changes, refusals } = render({
            commit: () => {
                throw new Error('No connection.');
            },
        });
        await type(wrapper, 'tubeless', 'Enter');
        expect(changes).toEqual([]);
        expect(refusals).toEqual(['No connection.']);
        expect(box().attributes('aria-busy')).toBeUndefined();
        expect(input().element.readOnly).toBe(false);
        expect(input().element.value).toBe('tubeless');
        await nextTick();
        expect(live().text()).toBe('Tag tubeless was not added');
    });

    it('refuses when a thenable throws in its then, and reports a double call once', async () => {
        const bad = {
            then: () => {
                throw new Error('Broken.');
            },
        };
        const twice = {
            then: (ok: () => void) => {
                ok();
                ok();
            },
        };
        const writes: unknown[] = [bad, twice];
        const { wrapper, box, changes, refusals } = render({
            commit: () => writes.shift(),
        });
        await type(wrapper, 'tubeless', 'Enter');
        await settle(() => {});
        expect(refusals.at(-1)).toBe('Broken.');
        expect(box().attributes('aria-busy')).toBeUndefined();
        keydown(wrapper, 'Enter');
        await settle(() => {});
        expect(changes).toEqual([['tubeless']]);
    });

    it('leaves ArrowDown alone while a commit waits', async () => {
        const write = deferred();
        const { wrapper, input } = render({
            commit: () => write.promise,
            suggestions: [{ value: 'tubes', label: 'tubes' }],
        });
        await type(wrapper, 'tub', 'Enter');
        expect(keydown(wrapper, 'ArrowDown')).toBe(true);
        await nextTick();
        expect(input().attributes('aria-activedescendant')).toBeUndefined();
        expect(wrapper.find('[data-slot="tag-input-panel"]').exists()).toBe(false);
    });
});
