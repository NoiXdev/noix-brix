import { PANEL_STACK_LABELS } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, onMounted, ref, type VNode } from 'vue';
import {
    ConfirmDialog,
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuTrigger,
    PanelStack,
    type PanelStackPanel,
} from '../../index';
import { provideUiLabels } from '../../labels';
import { providePortalTarget } from '../../portalTarget';
import { PANEL_STACK_BAR_NAME } from './panelStackClasses';
import StackPanel from './StackPanel.vue';

/** jsdom lays nothing out: the stack's own width, and the observers to tell about a new one. */
let width = 0;
const observers = new Set<() => void>();
async function resize(to: number): Promise<void> {
    width = to;
    observers.forEach((told) => told());
    await settle();
}
async function settle(): Promise<void> {
    await flushPromises();
    await nextTick();
}

const note = (name: string): PanelStackPanel => ({
    id: name.toLowerCase(),
    title: `Note to ${name}`,
});
const IDA = note('Ida');
const OTTO = note('Otto');
const LENE = note('Lene');
const NOTES = [IDA, OTTO, LENE];

let built: string[] = [];
const Note = defineComponent({
    props: { id: { type: String, required: true } },
    setup(props) {
        onMounted(() => built.push(props.id));
        return () => [
            h('input', { 'aria-label': `Subject ${props.id}` }),
            h('textarea', { 'aria-label': `Text ${props.id}` }),
        ];
    },
});
const content = { panel: ({ panel }: { panel: PanelStackPanel }) => h(Note, { id: panel.id }) };

const heard = { minimised: vi.fn(), close: vi.fn() };
/** An application: a button per note, a stack, and what it reports. */
function app(start: PanelStackPanel[] = [], ask = false) {
    return defineComponent(() => {
        const panels = ref(start);
        const asked = ref<string | null>(null);
        const drop = (id: string | null) => {
            panels.value = panels.value.filter((panel) => panel.id !== id);
        };
        return () => [
            ...NOTES.map((panel) =>
                h(
                    'button',
                    { onClick: () => (panels.value = [...panels.value, panel]) },
                    `Write ${panel.id}`,
                ),
            ),
            h(
                PanelStack,
                {
                    panels: panels.value,
                    'onUpdate:minimised': heard.minimised,
                    onClose: (id: string) => {
                        heard.close(id);
                        if (ask) asked.value = id;
                        else drop(id);
                    },
                },
                content,
            ),
            h(ConfirmDialog, {
                open: asked.value !== null,
                title: 'Discard the note?',
                confirmLabel: 'Discard',
                'onUpdate:open': (open: boolean) => {
                    if (!open) asked.value = null;
                },
                onConfirm: () => {
                    drop(asked.value);
                    asked.value = null;
                },
            }),
        ];
    });
}

const mounted: VueWrapper[] = [];
async function show(component: Parameters<typeof mount>[0], options: object = {}) {
    const wrapper = mount(component, { attachTo: document.body, ...options });
    mounted.push(wrapper);
    await settle();
    return wrapper;
}
const stack = (props: object, extra: () => VNode[] = () => []) =>
    defineComponent(() => () => [h(PanelStack, props as never, content), ...extra()]);

const nameOf = (element: Element): string =>
    element.getAttribute('aria-label') ??
    document.getElementById(element.getAttribute('aria-labelledby') ?? '')?.textContent ??
    element.textContent!.trim();
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const button = (name: string) => {
    const found = all('button').filter(
        (element) => element.closest('[hidden]') === null && nameOf(element) === name,
    );
    if (found.length !== 1) throw new Error(`${found.length} buttons named ${name}`);
    return found[0]!;
};
async function press(name: string): Promise<void> {
    const element = button(name);
    element.focus();
    element.click();
    await settle();
}
const panel = (who: PanelStackPanel) =>
    all('[role="dialog"]').find((element) => nameOf(element) === who.title)!;
const shut = (who: PanelStackPanel) =>
    document.querySelector<HTMLElement>(
        `[data-slot="panel-stack-bar"][data-panel="${who.id}"] button`,
    );
const field = (who: PanelStackPanel) =>
    document.querySelector<HTMLInputElement>(`[aria-label="Subject ${who.id}"]`)!;
const standing = () =>
    all('[data-slot="panel-stack-panel"]:not([hidden])').map((element) => element.dataset.panel);
const last = (spy: ReturnType<typeof vi.fn>): unknown => spy.mock.lastCall?.[0];
async function key(type: string, init: KeyboardEventInit): Promise<boolean> {
    const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });
    document.activeElement!.dispatchEvent(event);
    await settle();
    return event.defaultPrevented;
}
const escape = (init: KeyboardEventInit = {}) => key('keydown', { key: 'Escape', ...init });

beforeEach(() => {
    width = 1400;
    built = [];
    observers.clear();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
    vi.stubGlobal(
        'ResizeObserver',
        class {
            private readonly told: () => void;
            constructor(told: () => void) {
                this.told = told;
            }
            observe(target: HTMLElement): void {
                if (target.dataset.slot === 'panel-stack') observers.add(this.told);
            }
            unobserve(): void {}
            disconnect(): void {
                observers.delete(this.told);
            }
        },
    );
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            observe(): void {}
            disconnect(): void {}
        },
    );
    heard.minimised.mockClear();
    heard.close.mockClear();
});
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('PanelStack', () => {
    it('draws a region with a non-modal dialog per panel, named by its title', async () => {
        await show(app([IDA, OTTO]));
        const region = document.querySelector('[role="region"]')!;
        expect(region.getAttribute('aria-label')).toBe('Open panels');
        expect(region.parentElement).toBe(document.body);
        expect(standing()).toEqual(['ida', 'otto']);
        expect(panel(IDA).getAttribute('aria-modal')).toBeNull();
        expect(panel(IDA).contains(field(IDA))).toBe(true);
        expect(document.activeElement).toBe(document.body);
    });

    it('is no landmark while it holds nothing', async () => {
        await show(app());
        expect(all('[data-slot="panel-stack"]')).toHaveLength(1);
        expect(all('[role="region"]')).toHaveLength(0);
    });

    it('focuses the first field of a panel that opens, and the opener once it closes', async () => {
        await show(app());
        await press('Write ida');
        expect(document.activeElement).toBe(field(IDA));
        await press('Close Note to Ida');
        expect(heard.close).toHaveBeenCalledWith('ida');
        expect(document.activeElement).toBe(button('Write ida'));
    });

    it('does nothing itself when the cross is pressed', async () => {
        await show(stack({ panels: [IDA], onClose: heard.close }));
        await press('Close Note to Ida');
        expect(heard.close).toHaveBeenCalledTimes(1);
        expect(standing()).toEqual(['ida']);
    });

    it('minimises to a bar and back, and builds the content once', async () => {
        await show(app());
        await press('Write ida');
        const text = document.querySelector<HTMLTextAreaElement>('[aria-label="Text ida"]')!;
        text.focus();
        text.value = 'The wheel is true again.';
        await press('Minimise Note to Ida');
        expect(standing()).toEqual([]);
        expect(last(heard.minimised)).toEqual(['ida']);
        expect(document.activeElement).toBe(shut(IDA));
        expect(shut(IDA)!.getAttribute('aria-expanded')).toBe('false');
        await press('Note to Ida');
        expect(last(heard.minimised)).toEqual([]);
        expect(document.activeElement).toBe(text);
        expect(text.value).toBe('The wheel is true again.');
        expect(built).toEqual(['ida']);
    });

    it('folds the panel open longest, says so, and keeps it a bar when there is room again', async () => {
        await show(app(NOTES));
        expect(standing()).toEqual(['ida', 'otto', 'lene']);
        await resize(1000);
        expect(standing()).toEqual(['otto', 'lene']);
        expect(heard.minimised.mock.calls).toEqual([[['ida']]]);
        expect(document.querySelector('[role="status"]')!.textContent).toBe(
            'Note to Ida minimised to make room',
        );
        await resize(1400);
        expect(standing()).toEqual(['otto', 'lene']);
        // Opened again it counts as the newest and stands at the end.
        await press('Note to Ida');
        expect(standing()).toEqual(['otto', 'lene', 'ida']);
    });

    it('never puts a panel that stays back into the page when another one moves', async () => {
        await show(app(NOTES));
        await press('Minimise Note to Ida');
        const moves = vi.spyOn(Node.prototype, 'insertBefore');
        const appends = vi.spyOn(Node.prototype, 'appendChild');
        await press('Note to Ida');
        const touched = [...moves.mock.calls, ...appends.mock.calls].map(([node]) => node);
        expect(touched).not.toContain(panel(OTTO));
        expect(touched).not.toContain(panel(LENE));
        expect(touched).toContain(panel(IDA));
    });

    it('folds what has no room though a caller ignores it, and reports it once', async () => {
        await show(
            stack({
                panels: NOTES,
                minimised: [],
                'onUpdate:minimised': heard.minimised,
                onClose: heard.close,
            }),
        );
        await resize(1000);
        expect(standing()).toEqual(['otto', 'lene']);
        expect(heard.minimised.mock.calls).toEqual([[['ida']]]);
        await press('Note to Ida');
        expect(standing()).toEqual(['lene', 'ida']);
    });

    it('stands the newest panel and reports nothing where nothing can be measured', async () => {
        width = 0;
        await show(app(NOTES));
        expect(standing()).toEqual(['lene']);
        expect(heard.minimised).not.toHaveBeenCalled();
    });

    it('follows a controlled list, and focuses a panel the caller opens again', async () => {
        const minimised = ref(['ida', 'otto']);
        await show(
            defineComponent(
                () => () =>
                    h(
                        PanelStack,
                        {
                            panels: [IDA, OTTO],
                            minimised: minimised.value,
                            'onUpdate:minimised': (next: string[]) => (minimised.value = next),
                        },
                        content,
                    ),
            ),
        );
        expect(standing()).toEqual([]);
        minimised.value = ['otto'];
        await settle();
        expect(standing()).toEqual(['ida']);
        expect(document.activeElement).toBe(field(IDA));
    });

    it('forgets a panel that leaves', async () => {
        const panels = ref([IDA]);
        await show(
            defineComponent(
                () => () =>
                    h(
                        PanelStack,
                        { panels: panels.value, 'onUpdate:minimised': heard.minimised },
                        content,
                    ),
            ),
        );
        await press('Minimise Note to Ida');
        panels.value = [];
        await settle();
        expect(last(heard.minimised)).toEqual([]);
        panels.value = [IDA];
        await settle();
        expect(standing()).toEqual(['ida']);
    });

    it('goes on to the next panel, then the one before, when one closes', async () => {
        await show(app(NOTES));
        await press('Close Note to Otto');
        expect(document.activeElement).toBe(field(LENE));
        await press('Close Note to Lene');
        expect(document.activeElement).toBe(field(IDA));
    });

    it('goes on to the next panel after a question the caller asked first', async () => {
        await show(app([IDA, OTTO], true));
        await press('Close Note to Ida');
        expect(standing()).toEqual(['ida', 'otto']);
        await press('Discard');
        await vi.waitFor(() => expect(document.activeElement).toBe(field(OTTO)));
    });

    it('returns to the cross when the question is answered with no', async () => {
        await show(app([IDA], true));
        await press('Close Note to Ida');
        await press('Cancel');
        await vi.waitFor(() => expect(document.activeElement).toBe(button('Close Note to Ida')));
    });

    it('opens on from a menu row, and closes back to its trigger', async () => {
        await show(
            defineComponent(() => {
                const panels = ref<PanelStackPanel[]>([]);
                return () => [
                    h(MenuRoot, null, () => [
                        h(MenuTrigger, null, () => 'Job'),
                        h(MenuContent, null, () =>
                            h(MenuItem, { onSelect: () => (panels.value = [IDA]) }, () => 'Write'),
                        ),
                    ]),
                    h(
                        PanelStack,
                        { panels: panels.value, onClose: () => (panels.value = []) },
                        content,
                    ),
                ];
            }),
        );
        await press('Job');
        const trigger = all('button').find((element) => element.textContent === 'Job')!;
        const row = document.querySelector<HTMLElement>('[role="menuitem"]')!;
        row.focus();
        row.click();
        await vi.waitFor(() => expect(document.activeElement).toBe(field(IDA)));
        await press('Close Note to Ida');
        expect(document.activeElement).toBe(trigger);
    });

    it('takes its words from the label contract, and a consumer its class', async () => {
        await show(
            defineComponent(() => {
                provideUiLabels({ panelStackLabel: 'Notizen' });
                return () =>
                    h(
                        PanelStack,
                        { panels: [IDA], class: 'z-20', 'data-testid': 'notes' } as never,
                        content,
                    );
            }),
        );
        const region = document.querySelector<HTMLElement>('[role="region"]')!;
        expect(region.getAttribute('aria-label')).toBe('Notizen');
        expect(region.dataset.testid).toBe('notes');
        expect(region.classList.contains('z-20')).toBe(true);
        expect(region.classList.contains('z-40')).toBe(false);
    });
});

describe('the "+N" menu of a PanelStack', () => {
    it('holds the oldest bars, oldest first', async () => {
        width = 500;
        await show(app(NOTES));
        expect(standing()).toEqual(['lene']);
        expect(shut(IDA)).toBeNull();
        await press('More panels: 2');
        expect(all('[role="menuitem"]').map((row) => row.textContent!.trim())).toEqual([
            'Note to Ida',
            'Note to Otto',
        ]);
    });

    it('opens a panel from its row and gives it the focus', async () => {
        width = 500;
        await show(app(NOTES));
        await press('More panels: 2');
        const row = document.querySelector<HTMLElement>('[role="menuitem"]')!;
        row.focus();
        row.click();
        await vi.waitFor(() => expect(document.activeElement).toBe(field(IDA)));
        expect(standing()).toEqual(['ida']);
        // A later close of the menu is the menu's own again.
        await press('More panels: 2');
        await escape();
        await vi.waitFor(() => expect(document.activeElement).toBe(button('More panels: 2')));
    });
});

describe('the size of a panel of a PanelStack', () => {
    it('counts what fits with the width the caller sets', async () => {
        width = 1200;
        await show(app(NOTES));
        expect(standing()).toEqual(['ida', 'otto', 'lene']);
        mounted.pop()!.unmount();
        const style = '--brix-panel-stack-panel-width: 480px';
        await show(stack({ panels: NOTES, style }));
        expect(standing()).toEqual(['otto', 'lene']);
    });
});

describe('the bar slot of a PanelStack', () => {
    type Draft = PanelStackPanel & { elsewhere?: boolean };
    const drafts: Draft[] = [{ ...IDA, elsewhere: true }, { ...OTTO, elsewhere: true }, LENE];
    const drawBar = ({ panel: draft }: { panel: Draft }) =>
        draft.elsewhere ? [draft.title, h('span', ' open elsewhere')] : [];
    const withBar = (props: object) =>
        defineComponent(
            () => () => h(PanelStack, props as never, { ...content, bar: drawBar } as never),
        );

    it('draws the bar, which is named by it, and leaves the title elsewhere', async () => {
        await show(withBar({ panels: drafts, minimised: ['ida', 'lene'] }));
        const bar = shut(IDA)!;
        expect(bar.textContent!.trim()).toBe('Note to Ida open elsewhere');
        expect(bar.hasAttribute('aria-label')).toBe(false);
        expect(bar.parentElement!.querySelectorAll('button')).toHaveLength(2);
        button('Close Note to Ida');
        expect(panel(OTTO)).toBeTruthy();
        // Where it draws nothing the title stands, so that no bar is without a name.
        expect(shut(LENE)!.textContent!.trim()).toBe('Note to Lene');
        bar.click();
        await settle();
        expect(standing()).toEqual(['otto', 'ida']);
    });

    it('draws the rows of the "+N" menu too', async () => {
        width = 500;
        await show(withBar({ panels: drafts, minimised: ['ida', 'otto'] }));
        await press('More panels: 2');
        expect(all('[role="menuitem"]').map((row) => row.textContent!.trim())).toEqual([
            'Note to Ida open elsewhere',
            'Note to Otto open elsewhere',
        ]);
    });

    it('changes nothing where it is not given', async () => {
        await show(stack({ panels: [IDA], minimised: ['ida'] }));
        expect(shut(IDA)!.innerHTML).toBe('Note to Ida');
        expect(shut(IDA)!.className).toBe(PANEL_STACK_BAR_NAME);
    });
});

describe('the height of the bars of a PanelStack', () => {
    it('is said on the page while there are bars, and taken back with the stack', async () => {
        const bars = () =>
            document.documentElement.style.getPropertyValue('--brix-panel-stack-bars-height');
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.dataset.slot === 'panel-stack-bar' ? 40 : 480;
        });
        await show(app([IDA, OTTO]));
        expect(bars()).toBe('0px');
        await press('Minimise Note to Ida');
        expect(bars()).toBe('56px');
        await press('Note to Ida');
        expect(bars()).toBe('0px');
        mounted.pop()!.unmount();
        expect(bars()).toBe('');
    });
});

describe('Escape in a PanelStack', () => {
    it('minimises the panel it is in, once for a held key, and never closes', async () => {
        await show(app([IDA, OTTO]));
        field(OTTO).focus();
        expect(await escape()).toBe(true);
        expect(standing()).toEqual(['ida']);
        expect(document.activeElement).toBe(shut(OTTO));
        field(IDA).focus();
        await escape({ repeat: true });
        expect(standing()).toEqual(['ida']);
        await key('keyup', { key: 'Escape' });
        await escape();
        expect(standing()).toEqual([]);
        // On a bar it does nothing.
        await key('keyup', { key: 'Escape' });
        await escape();
        expect(heard.close).not.toHaveBeenCalled();
    });

    it('is not taken from the page', async () => {
        await show(app([IDA]));
        button('Write otto').focus();
        expect(await escape()).toBe(false);
        expect(standing()).toEqual(['ida']);
    });

    it('is left to a composition and to a handler of the caller', async () => {
        await show(
            stack({
                panels: [IDA],
                onKeydown: (event: KeyboardEvent) => {
                    if (event.shiftKey) event.preventDefault();
                },
            }),
        );
        field(IDA).focus();
        await escape({ isComposing: true });
        await escape({ shiftKey: true });
        expect(standing()).toEqual(['ida']);
    });
});

describe('a composition in a PanelStack', () => {
    it('is never cut: the panel folds once it is over', async () => {
        await show(app([IDA, OTTO]));
        field(IDA).focus();
        field(IDA).dispatchEvent(new Event('compositionstart', { bubbles: true }));
        button('Minimise Note to Ida').click();
        await settle();
        expect(standing()).toEqual(['ida', 'otto']);
        field(IDA).dispatchEvent(new Event('compositionend', { bubbles: true }));
        await vi.waitFor(() => expect(standing()).toEqual(['otto']));
    });
});

describe('where a PanelStack is drawn', () => {
    it('goes into a provided target, and in place for null', async () => {
        const frame = document.createElement('div');
        document.body.append(frame);
        await show(
            defineComponent(() => {
                providePortalTarget(frame);
                return () => h(PanelStack, { panels: [IDA] }, content);
            }),
        );
        expect(frame.contains(panel(IDA))).toBe(true);
        mounted.pop()!.unmount();
        const wrapper = await show(
            defineComponent(
                () => () => h('div', h(PanelStack, { panels: [IDA], portalTarget: null }, content)),
            ),
        );
        expect(wrapper.element.contains(panel(IDA))).toBe(true);
    });
});

describe('one panel of a PanelStack', () => {
    it('hands its content to the session once, and takes it back as it leaves', async () => {
        const session = { enter: vi.fn(), leave: vi.fn() };
        const wrapper = await show(StackPanel as never, {
            props: {
                id: 'ida',
                title: 'Note',
                open: true,
                enlarged: false,
                phone: false,
                session,
                labels: PANEL_STACK_LABELS,
            },
        });
        const content = wrapper.element.querySelector('[data-slot="panel-stack-content"]');
        expect(session.enter.mock.calls).toEqual([['ida', content]]);
        await wrapper.setProps({ open: false, title: 'Note to Ida' } as never);
        expect(session.enter).toHaveBeenCalledTimes(1);
        mounted.pop()!.unmount();
        expect(session.leave.mock.calls).toEqual([['ida']]);
    });
});
