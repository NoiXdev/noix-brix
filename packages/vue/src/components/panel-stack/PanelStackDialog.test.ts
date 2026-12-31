import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, onMounted, ref } from 'vue';
import { PanelStack, PopoverPanel, type PanelStackPanel } from '../../index';
import DialogSlot from './DialogSlot.vue';

/** A panel drawn in the shipped dialog: enlarged beside the row, or open on a phone. */
let phone = false;
const phones = new Set<() => void>();
const note = (name: string): PanelStackPanel => ({
    id: name.toLowerCase(),
    title: `Note to ${name}`,
});
const IDA = note('Ida');
const OTTO = note('Otto');

let built: string[] = [];
const Note = defineComponent({
    props: { id: { type: String, required: true } },
    setup(props) {
        onMounted(() => built.push(props.id));
        const open = ref(false);
        return () => [
            h('input', { 'aria-label': `Subject ${props.id}` }),
            h(
                PopoverPanel,
                { open: open.value, 'onUpdate:open': (next: boolean) => (open.value = next) },
                {
                    trigger: () => h('button', `Parts ${props.id}`),
                    panel: () => h('button', `Chain ${props.id}`),
                },
            ),
            h('button', `Send ${props.id}`),
        ];
    },
});
const heard = { enlarged: vi.fn(), minimised: vi.fn(), close: vi.fn() };
const mounted: VueWrapper[] = [];
/** An application that keeps the panels and both models, or holds `enlarged` where it is. */
async function show(
    start: PanelStackPanel[],
    begin: { enlarged?: string; minimised?: string[]; held?: boolean } = {},
) {
    const enlarged = ref<string | null>(begin.enlarged ?? null);
    const minimised = ref(begin.minimised ?? []);
    const App = defineComponent(() => {
        const panels = ref(start);
        return () =>
            h(
                PanelStack,
                {
                    panels: panels.value,
                    enlarged: enlarged.value,
                    'onUpdate:enlarged': (id: string | null) => {
                        heard.enlarged(id);
                        if (!begin.held) enlarged.value = id;
                    },
                    minimised: minimised.value,
                    'onUpdate:minimised': (ids: string[]) => {
                        heard.minimised(ids);
                        minimised.value = ids;
                    },
                    onClose: (id: string) => {
                        heard.close(id);
                        panels.value = panels.value.filter((panel) => panel.id !== id);
                    },
                },
                {
                    panel: ({ panel }: { panel: PanelStackPanel }) => h(Note, { id: panel.id }),
                },
            );
    });
    mounted.push(mount(App, { attachTo: document.body }));
    await later();
    return { minimised };
}
async function later(): Promise<void> {
    await flushPromises();
    await new Promise((done) => setTimeout(done, 5));
    await nextTick();
}

const nameOf = (element: Element): string | null =>
    document.getElementById(element.getAttribute('aria-labelledby') ?? '')?.textContent ??
    element.getAttribute('aria-label') ??
    element.textContent;
const named = (name: string) =>
    [...document.querySelectorAll<HTMLElement>('button')].find(
        (element) => nameOf(element) === name,
    )!;
async function press(name: string): Promise<void> {
    named(name).focus();
    named(name).click();
    await later();
}
async function key(type: string, name: string): Promise<void> {
    document.activeElement!.dispatchEvent(
        new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }),
    );
    await later();
}
const field = (who: PanelStackPanel) =>
    document.querySelector<HTMLInputElement>(`[aria-label="Subject ${who.id}"]`)!;
const large = () => document.querySelector<HTMLElement>('[data-slot="panel-stack-dialog"]');
const dialog = () => large()?.closest<HTMLElement>('[role="dialog"]') ?? null;
const shell = (who: PanelStackPanel) =>
    document.querySelector<HTMLElement>(`[role="dialog"][data-panel="${who.id}"]`)!;

beforeEach(() => {
    phone = false;
    built = [];
    Object.values(heard).forEach((spy) => spy.mockClear());
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1400);
    for (const observer of ['ResizeObserver', 'IntersectionObserver']) {
        vi.stubGlobal(
            observer,
            class {
                observe(): void {}
                unobserve(): void {}
                disconnect(): void {}
            },
        );
    }
    vi.stubGlobal('matchMedia', (query: string) => ({
        get matches() {
            return phone && query === '(max-width: 639px)';
        },
        media: query,
        addEventListener: (_: string, told: () => void) => phones.add(told),
        removeEventListener: (_: string, told: () => void) => phones.delete(told),
    }));
});
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    phones.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('an enlarged panel', () => {
    it('is the same content in a modal dialog, with its place in the row kept', async () => {
        await show([IDA, OTTO]);
        const content = field(IDA);
        content.value = 'The wheel is true.';
        await press('Enlarge Note to Ida');
        expect(heard.enlarged.mock.calls).toEqual([['ida']]);
        expect(dialog()!.contains(content)).toBe(true);
        expect(dialog()!.textContent).toContain('Note to Ida');
        expect(field(IDA)).toBe(content);
        expect(content.value).toBe('The wheel is true.');
        expect(built).toEqual(['ida', 'otto']);
        expect(shell(IDA).classList.contains('invisible')).toBe(true);
        expect(shell(IDA).hidden).toBe(false);
        expect(shell(OTTO).classList.contains('invisible')).toBe(false);
        expect(document.activeElement).toBe(named('Shrink Note to Ida'));
    });

    it('shrinks back into its place, and keeps the focus', async () => {
        await show([IDA, OTTO], { enlarged: 'ida' });
        await press('Shrink Note to Ida');
        expect(heard.enlarged.mock.calls).toEqual([[null]]);
        expect(dialog()).toBeNull();
        expect(shell(IDA).contains(field(IDA))).toBe(true);
        expect(document.activeElement).toBe(named('Enlarge Note to Ida'));
    });

    it('shrinks on Escape, and folds only on the next one', async () => {
        await show([IDA], { enlarged: 'ida' });
        field(IDA).focus();
        await key('keydown', 'Escape');
        expect(dialog()).toBeNull();
        expect(shell(IDA).hidden).toBe(false);
        expect(heard.minimised).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(field(IDA));
        await key('keyup', 'Escape');
        await key('keydown', 'Escape');
        expect(shell(IDA).hidden).toBe(true);
    });

    it('shrinks on a press on the scrim, and not on one in it or in a layer of its own', async () => {
        await show([IDA], { enlarged: 'ida' });
        const down = async (target: Element) => {
            for (const type of ['pointerdown', 'pointerup', 'click']) {
                target.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
            }
            await later();
        };
        await down(field(IDA));
        expect(dialog()).not.toBeNull();
        await down(named('Parts ida'));
        await down(named('Chain ida'));
        expect(dialog()).not.toBeNull();
        await press('Parts ida');
        await down(document.querySelector('[data-testid="dialog-overlay"]')!);
        expect(dialog()).toBeNull();
        expect(heard.close).not.toHaveBeenCalled();
    });

    it('goes to its bar when it is minimised', async () => {
        await show([IDA], { enlarged: 'ida' });
        await press('Minimise Note to Ida');
        expect(heard.enlarged.mock.calls).toEqual([[null]]);
        expect(heard.minimised.mock.calls).toEqual([[['ida']]]);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(named('Note to Ida'));
    });

    it('is forgotten when it closes, and the next panel takes the focus', async () => {
        await show([IDA, OTTO], { enlarged: 'ida' });
        await press('Close Note to Ida');
        expect(heard.enlarged.mock.calls).toEqual([[null]]);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(field(OTTO));
    });

    it('never folds for want of room', async () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
        await show([IDA, OTTO], { enlarged: 'ida' });
        expect(shell(IDA).hidden).toBe(false);
        expect(shell(OTTO).hidden).toBe(true);
    });

    it('stays where a caller holds it', async () => {
        await show([IDA], { enlarged: 'ida', held: true });
        await press('Shrink Note to Ida');
        expect(heard.enlarged.mock.calls).toEqual([[null]]);
        expect(dialog()).not.toBeNull();
    });
});

describe('a panel on a phone', () => {
    it('fills the screen, has no Enlarge, and folds on Escape', async () => {
        phone = true;
        await show([IDA, OTTO]);
        expect(dialog()!.contains(field(OTTO))).toBe(true);
        expect(document.activeElement).toBe(field(OTTO));
        expect(dialog()!.classList.contains('h-[100dvh]')).toBe(true);
        expect(shell(OTTO).hidden).toBe(true);
        expect(named('Enlarge Note to Otto')).toBeUndefined();
        field(OTTO).focus();
        await key('keydown', 'Escape');
        expect(dialog()).toBeNull();
        expect(heard.minimised.mock.lastCall![0]).toContain('otto');
        expect(heard.enlarged).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(named('Note to Otto'));
        await key('keyup', 'Escape');
        await press('Note to Otto');
        expect(document.activeElement).toBe(field(OTTO));
    });

    it('takes the content of a panel that opens while another one is up', async () => {
        phone = true;
        const { minimised } = await show([IDA, OTTO], { minimised: ['otto'] });
        await later();
        expect(dialog()!.contains(field(IDA))).toBe(true);
        minimised.value = ['ida'];
        await later();
        expect(dialog()!.contains(field(OTTO))).toBe(true);
        expect(shell(IDA).contains(field(IDA))).toBe(true);
        expect(document.activeElement).toBe(field(OTTO));
        expect(built).toEqual(['ida', 'otto']);
    });

    it('moves the open panel over when the window becomes one', async () => {
        await show([IDA, OTTO]);
        const content = field(OTTO);
        phone = true;
        phones.forEach((told) => told());
        await later();
        expect(dialog()!.contains(content)).toBe(true);
        phone = false;
        phones.forEach((told) => told());
        await later();
        expect(dialog()).toBeNull();
        expect(shell(OTTO).contains(content)).toBe(true);
    });
});

describe('the slot of the dialog', () => {
    it('takes the content as it arrives and hands it back as it goes', () => {
        const session = { toDialog: vi.fn(), fromDialog: vi.fn() };
        const wrapper = mount(DialogSlot, {
            attachTo: document.body,
            props: { id: 'ida', session } as never,
        });
        expect(session.toDialog.mock.calls).toEqual([['ida', wrapper.element]]);
        wrapper.unmount();
        expect(session.fromDialog.mock.calls).toEqual([['ida']]);
    });
});
