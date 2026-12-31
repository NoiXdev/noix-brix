import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, shallowRef, type Component } from 'vue';
import { Button, Dialog, DialogSurface, type DialogFocusElement } from '../../index';

/**
 * `initialFocus` naming an element of the caller's: a template ref, as a template unwraps it or
 * as a render function hands it, and a getter. The named places (`close`, `panel`,
 * `first-field`) are in `DialogPhone.test.ts`; the rule for an element that is missing or refuses
 * the focus is core's (`dialogFocus.test.ts`).
 */

const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};
const panel = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
const named = (text: string): HTMLElement =>
    [...panel().querySelectorAll('button')].find((el) => el.textContent?.trim() === text)!;

const mounted: { unmount(): void }[] = [];
afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/** A page with a compiled template and a dialog that starts shut, as a consumer writes one. */
async function openHost(focus: string, start: null | undefined = null, cancel = '') {
    const onCancel = vi.fn();
    const onScrap = vi.fn();
    const Host = defineComponent({
        components: { JobDialog: Dialog, BrixButton: Button },
        setup() {
            const open = ref(false);
            const keep = ref<InstanceType<typeof Button> | null | undefined>(start);
            const native = ref<HTMLButtonElement | null>(null);
            return { open, keep, native, viaGetter: () => keep.value, onCancel, onScrap };
        },
        template: `
            <button type="button" id="opener" @click="open = true">Scrap job</button>
            <JobDialog v-model:open="open" title="Scrap job 1042?" :initial-focus="${focus}">
                <input aria-label="Reason" />
                <template #footer>
                    <BrixButton ref="keep" ${cancel} @click="onCancel">Keep it</BrixButton>
                    <button ref="native" type="button">Later</button>
                    <BrixButton @click="onScrap">Scrap</BrixButton>
                </template>
            </JobDialog>`,
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    const opener = document.querySelector<HTMLElement>('#opener')!;
    opener.focus();
    opener.click();
    await settle();
    return { onCancel, onScrap };
}

describe('Dialog: the focus on an element of the caller', () => {
    // Fails if: the ref is read before the footer has filled it.
    it.each([null, undefined])(
        'focuses a footer button by its template ref, which starts as %s',
        async (start) => {
            await openHost('keep', start);
            expect(document.activeElement).toBe(named('Keep it'));
        },
    );

    it("focuses a native button by its template ref, and a component's by a getter", async () => {
        await openHost('native');
        expect(document.activeElement).toBe(named('Later'));
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
        await openHost('viaGetter');
        expect(document.activeElement).toBe(named('Keep it'));
    });

    // jsdom turns no Enter into a click, so the press is sent as the browser sends it: to the
    // element that holds the focus. What is held here is that nothing else answers the key.
    it('leaves Enter to the focused Cancel, and starts no other action', async () => {
        const { onCancel, onScrap } = await openHost('keep');
        const key = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
        document.activeElement!.dispatchEvent(key);
        expect(key.defaultPrevented).toBe(false);
        expect(onScrap).not.toHaveBeenCalled();
        (document.activeElement as HTMLElement).click();
        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(onScrap).not.toHaveBeenCalled();
    });

    it('takes the panel when the element is missing, disabled or outside the dialog', async () => {
        await openHost('null');
        expect(document.activeElement).toBe(panel());
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
        await openHost('keep', null, 'disabled');
        expect(document.activeElement).toBe(panel());
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.id = 'outside';
        await openHost("() => $el.ownerDocument.querySelector('#outside')");
        expect(document.activeElement).toBe(panel());
    });
});

describe('Dialog: a template ref while the dialog is mounted open', () => {
    // Fails if: the first render's empty ref is what the dialog reads. `undefined` would then
    // leave the choice to the engine, with no error.
    it.each([
        [null, ''],
        [undefined, ''],
        [null, ':portal-target="null"'],
        [undefined, ':portal-target="null"'],
    ])('focuses the button when the ref starts as %s (%s)', async (start, target) => {
        const Host = defineComponent({
            components: { JobDialog: Dialog, BrixButton: Button },
            setup: () => ({ keep: ref<InstanceType<typeof Button> | null | undefined>(start) }),
            template: `
                <JobDialog :open="true" title="Scrap job 1042?" :initial-focus="keep" ${target}>
                    <input aria-label="Reason" />
                    <template #footer><BrixButton ref="keep">Keep it</BrixButton></template>
                </JobDialog>`,
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await settle();
        expect(document.activeElement).toBe(named('Keep it'));
    });
});

describe.each([
    ['Dialog', Dialog],
    ['DialogSurface', DialogSurface],
])('%s: a ref from a render function', (_, part) => {
    async function mountPart(focus: (keep: ReturnType<typeof shallowRef>) => DialogFocusElement) {
        const Host = defineComponent({
            setup() {
                const keep = shallowRef<HTMLButtonElement | null>(null);
                return () =>
                    h(
                        part as Component,
                        { open: true, title: 'Job', label: 'Job', initialFocus: focus(keep) },
                        () => [
                            h('input', { 'aria-label': 'Note' }),
                            h('button', { ref: keep, type: 'button' }, 'Keep it'),
                        ],
                    );
            },
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await settle();
    }

    it('takes the ref itself, and a getter', async () => {
        await mountPart((keep) => keep as DialogFocusElement);
        expect(document.activeElement).toBe(named('Keep it'));
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        await mountPart((keep) => () => keep.value as HTMLElement | null);
        expect(document.activeElement).toBe(named('Keep it'));
    });

    it('takes the panel for a getter that finds nothing', async () => {
        await mountPart(() => () => null);
        expect(document.activeElement).toBe(panel());
    });
});
