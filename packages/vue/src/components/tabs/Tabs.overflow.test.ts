import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, onMounted } from 'vue';
import Tabs from './Tabs.vue';
import type { TabItem } from './tabItem';

const jobTabs: TabItem[] = [
    { value: 'work', label: 'Work' },
    { value: 'checks', label: 'Checks', count: 12, countTone: 'info' },
    { value: 'alerts', label: 'Alerts', count: 3, countTone: 'danger' },
    { value: 'waiting', label: 'Waiting', count: 2, countTone: 'warning' },
    { value: 'history', label: 'History', count: 120, countTone: 'neutral' },
];
const untoned: TabItem[] = jobTabs.map((item) => ({ ...item, countTone: undefined }));

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

/** A stand-in for window.matchMedia that answers every query with `matches`. */
function stubMatchMedia(matches: boolean) {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            matches,
            media,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );
}

function mountTabs(props: Record<string, unknown> = {}) {
    const wrapper = mount(Tabs, {
        props: { items: jobTabs, modelValue: 'work', listLabel: 'Job sections', ...props },
        slots: {
            work: () => h('p', { 'data-testid': 'pane-work' }, 'Work'),
            alerts: () => h('p', { 'data-testid': 'pane-alerts' }, 'Alerts'),
        },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const list = (wrapper: VueWrapper) => wrapper.get('[data-slot="tabs-list"]');
const menuButton = () => document.body.querySelector<HTMLElement>('[data-testid="tabs-menu"]');
const row = (value: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="tabs-menu-${value}"]`);

describe('Tabs, toned counts', () => {
    it("keeps today's count without countTone", () => {
        const wrapper = mountTabs({ items: untoned, countCap: 99 });
        expect(list(wrapper).html()).toMatchInlineSnapshot(`
          "<div data-slot="tabs-list" data-variant="underline" aria-label="Job sections" class="no-scrollbar scroll-px-1 flex gap-0.5 -my-1 overflow-x-auto px-2.5 py-1" tabindex="-1" data-orientation="horizontal" dir="ltr" style="outline: none;" role="tablist" aria-orientation="horizontal"><button data-slot="tabs-trigger" data-testid="tab-work" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" data-reka-collection-item="" tabindex="0" data-orientation="horizontal" data-active="" id="reka-tabs-v-0-trigger-work" role="tab" type="button" aria-selected="true" data-state="active">
              <!--v-if--><span>Work</span>
              <!--v-if-->
              <!--v-if-->
            </button><button data-slot="tabs-trigger" data-testid="tab-checks" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" data-reka-collection-item="" tabindex="-1" data-orientation="horizontal" id="reka-tabs-v-0-trigger-checks" role="tab" type="button" aria-selected="false" data-state="inactive">
              <!--v-if--><span>Checks</span><span data-testid="tab-count-checks" class="bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">12</span>
              <!--v-if-->
              <!--v-if-->
            </button><button data-slot="tabs-trigger" data-testid="tab-alerts" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" data-reka-collection-item="" tabindex="-1" data-orientation="horizontal" id="reka-tabs-v-0-trigger-alerts" role="tab" type="button" aria-selected="false" data-state="inactive">
              <!--v-if--><span>Alerts</span><span data-testid="tab-count-alerts" class="bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">3</span>
              <!--v-if-->
              <!--v-if-->
            </button><button data-slot="tabs-trigger" data-testid="tab-waiting" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" data-reka-collection-item="" tabindex="-1" data-orientation="horizontal" id="reka-tabs-v-0-trigger-waiting" role="tab" type="button" aria-selected="false" data-state="inactive">
              <!--v-if--><span>Waiting</span><span data-testid="tab-count-waiting" class="bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">2</span>
              <!--v-if-->
              <!--v-if-->
            </button><button data-slot="tabs-trigger" data-testid="tab-history" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" data-reka-collection-item="" tabindex="-1" data-orientation="horizontal" id="reka-tabs-v-0-trigger-history" role="tab" type="button" aria-selected="false" data-state="inactive">
              <!--v-if--><span>History</span><span data-testid="tab-count-history" aria-hidden="true" class="bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">99+</span><span data-slot="tabs-count-label" class="sr-only">120</span>
              <!--v-if-->
            </button></div>"
        `);
        const pill = mountTabs({ items: untoned, variant: 'pill' });
        expect(list(pill).html()).toMatchInlineSnapshot(`
          "<div data-slot="tabs-list" data-variant="pill" aria-label="Job sections" class="flex flex-wrap gap-1" tabindex="-1" data-orientation="horizontal" dir="ltr" style="outline: none;" role="tablist" aria-orientation="horizontal"><button data-slot="tabs-trigger" data-testid="tab-work" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" data-reka-collection-item="" tabindex="0" data-orientation="horizontal" data-active="" id="reka-tabs-v-0-trigger-work" role="tab" type="button" aria-selected="true" data-state="active">
              <!--v-if--><span>Work</span>
              <!--v-if-->
              <!--v-if-->
            </button><button data-slot="tabs-trigger" data-testid="tab-checks" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" data-reka-collection-item="" tabindex="-1" data-orientation="horizontal" id="reka-tabs-v-0-trigger-checks" role="tab" type="button" aria-selected="false" data-state="inactive">
              <!--v-if--><span>Checks</span><span data-testid="tab-count-checks" class="bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">12</span>
              <!--v-if-->
              <!--v-if-->
            </button><button data-slot="tabs-trigger" data-testid="tab-alerts" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" data-reka-collection-item="" tabindex="-1" data-orientation="horizontal" id="reka-tabs-v-0-trigger-alerts" role="tab" type="button" aria-selected="false" data-state="inactive">
              <!--v-if--><span>Alerts</span><span data-testid="tab-count-alerts" class="bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">3</span>
              <!--v-if-->
              <!--v-if-->
            </button><button data-slot="tabs-trigger" data-testid="tab-waiting" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" data-reka-collection-item="" tabindex="-1" data-orientation="horizontal" id="reka-tabs-v-0-trigger-waiting" role="tab" type="button" aria-selected="false" data-state="inactive">
              <!--v-if--><span>Waiting</span><span data-testid="tab-count-waiting" class="bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">2</span>
              <!--v-if-->
              <!--v-if-->
            </button><button data-slot="tabs-trigger" data-testid="tab-history" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" data-reka-collection-item="" tabindex="-1" data-orientation="horizontal" id="reka-tabs-v-0-trigger-history" role="tab" type="button" aria-selected="false" data-state="inactive">
              <!--v-if--><span>History</span><span data-testid="tab-count-history" class="bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">120</span>
              <!--v-if-->
              <!--v-if-->
            </button></div>"
        `);
    });

    it('draws a toned count on an opaque ground', () => {
        const wrapper = mountTabs({ countCap: 99 });
        const count = wrapper.get('[data-testid="tab-count-alerts"]');
        expect(count.classes()).toEqual(expect.arrayContaining(['bg-background', 'rounded-full']));
        const inner = count.get('span');
        expect(inner.classes()).toEqual(
            expect.arrayContaining([
                'bg-destructive/10',
                'text-destructive-on-wash',
                'tabular-nums',
            ]),
        );
        expect(inner.text()).toBe('3');
        expect(wrapper.get('[data-testid="tab-count-history"]').text()).toBe('99+');
        expect(wrapper.get('[data-testid="tab-history"] .sr-only').text()).toBe('120');
    });
});

describe('Tabs, overflow', () => {
    it('wraps instead of scrolling', () => {
        const wrapper = mountTabs({ overflow: 'wrap' });
        const classes = list(wrapper).classes();
        expect(classes).toContain('flex-wrap');
        for (const gone of ['no-scrollbar', 'overflow-x-auto', '-my-1', 'py-1']) {
            expect(classes).not.toContain(gone);
        }
    });

    it('renders one branch below menuBelow', async () => {
        stubMatchMedia(false);
        const narrow = mountTabs({ overflow: 'menu' });
        await flushPromises();
        expect(narrow.find('[data-slot="tabs-list"]').exists()).toBe(false);
        expect(menuButton()!.getAttribute('aria-haspopup')).toBe('menu');
        expect(narrow.find('[data-testid="pane-work"]').exists()).toBe(true);
        narrow.unmount();
        mounted.splice(0);

        stubMatchMedia(true);
        const wide = mountTabs({ overflow: 'menu' });
        await flushPromises();
        expect(wide.find('[data-slot="tabs-list"]').exists()).toBe(true);
        expect(menuButton()).toBeNull();
    });

    it('selects from the menu and returns focus to the button', async () => {
        stubMatchMedia(false);
        const wrapper = mountTabs({ overflow: 'menu' });
        await flushPromises();
        await wrapper.get('[data-testid="tabs-menu"]').trigger('click');
        await flushPromises();
        expect(row('work')!.getAttribute('aria-checked')).toBe('true');
        row('alerts')!.click();
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([
            'alerts',
            { source: 'pointer' },
        ]);
        // The engine hands focus back on its close, after the frame the row left on.
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(document.activeElement).toBe(menuButton());

        await wrapper.setProps({ modelValue: 'alerts' });
        await wrapper.get('[data-testid="tabs-menu"]').trigger('click');
        await flushPromises();
        row('waiting')!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
        );
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([
            'waiting',
            { source: 'keyboard' },
        ]);
    });

    it("reads a capped count in full in the menu button's name", async () => {
        stubMatchMedia(false);
        const wrapper = mountTabs({ overflow: 'menu', modelValue: 'history', countCap: 99 });
        await flushPromises();
        const button = menuButton()!;
        expect(button.getAttribute('aria-label')).toBe('History, 120');
        expect(button.textContent).toContain('99+');
        await wrapper.get('[data-testid="tabs-menu"]').trigger('click');
        await flushPromises();
        expect(row('checks')!.textContent).toContain('12');
    });
});

/** A matchMedia stand-in whose answer the test flips, firing `change` like a resize. */
function stubResizableMatchMedia(initial: boolean) {
    let matches = initial;
    const listeners = new Set<() => void>();
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            get matches() {
                return matches;
            },
            media,
            onchange: null,
            addEventListener: (_: string, fn: () => void) => listeners.add(fn),
            removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );
    return (next: boolean) => {
        matches = next;
        listeners.forEach((fn) => fn());
    };
}

const links: TabItem[] = [
    { value: 'work', label: 'Work', to: '/jobs/7/work' },
    { value: 'alerts', label: 'Alerts', to: '/jobs/7/alerts', count: 3 },
    { value: 'history', label: 'History', to: '/jobs/7/history', count: 120 },
];

describe('Tabs, the menu across the breakpoint', () => {
    function mountWithField(props: Record<string, unknown> = {}) {
        const mountsOf = { work: 0 };
        const Field = defineComponent({
            setup() {
                onMounted(() => {
                    mountsOf.work += 1;
                });
                return () => h('input', { 'data-testid': 'field', 'aria-label': 'Note' });
            },
        });
        const wrapper = mount(Tabs, {
            props: {
                items: jobTabs,
                modelValue: 'work',
                listLabel: 'Job sections',
                overflow: 'menu',
                ...props,
            },
            slots: { work: () => h(Field) },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        return { wrapper, mountsOf };
    }

    it('mounts the active panel once on a phone', async () => {
        stubMatchMedia(false);
        const { mountsOf } = mountWithField();
        await flushPromises();
        expect(menuButton()).not.toBeNull();
        expect(mountsOf.work).toBe(1);
    });

    it('keeps a typed value and its focus when the breakpoint is crossed, both ways', async () => {
        const resize = stubResizableMatchMedia(true);
        const { wrapper, mountsOf } = mountWithField();
        await flushPromises();
        const field = wrapper.get<HTMLInputElement>('[data-testid="field"]').element;
        field.value = 'Brake pads';
        field.focus();
        resize(false);
        await flushPromises();
        expect(menuButton()).not.toBeNull();
        expect(wrapper.get('[data-testid="field"]').element).toBe(field);
        expect(field.value).toBe('Brake pads');
        expect(document.activeElement).toBe(field);
        resize(true);
        await flushPromises();
        expect(menuButton()).toBeNull();
        expect(wrapper.get('[data-testid="field"]').element).toBe(field);
        expect(document.activeElement).toBe(field);
        expect(mountsOf.work).toBe(1);
    });

    it('keeps the panels tab panels, named by the menu button', async () => {
        stubMatchMedia(false);
        const { wrapper } = mountWithField();
        await flushPromises();
        const panel = wrapper.get('[data-testid="tabpanel-work"]').element;
        expect(panel.getAttribute('role')).toBe('tabpanel');
        const button = menuButton()!;
        expect(button.id).not.toBe('');
        expect(panel.getAttribute('aria-labelledby')).toBe(button.id);
    });

    it('takes the full width, the count beside the label', async () => {
        stubMatchMedia(false);
        mountTabs({ overflow: 'menu', modelValue: 'alerts' });
        await flushPromises();
        const classes = menuButton()!.className.split(' ');
        expect(classes).toEqual(expect.arrayContaining(['w-full', 'justify-between']));
        expect(classes).not.toContain('self-start');
    });

    it('shows the capped figure in a row, the full number read', async () => {
        stubMatchMedia(false);
        const wrapper = mountTabs({ overflow: 'menu', countCap: 99 });
        await flushPromises();
        await wrapper.get('[data-testid="tabs-menu"]').trigger('click');
        await flushPromises();
        const history = row('history')!;
        const hint = history.querySelector('[aria-hidden="true"]')!;
        expect(hint.textContent).toBe('99+');
        expect(history.querySelector('.sr-only')!.textContent).toBe('120');
        expect(row('checks')!.querySelector('.sr-only')).toBeNull();
    });

    it('draws a link menu: anchors, the current one ticked, and a choice closes it', async () => {
        stubMatchMedia(false);
        const wrapper = mountTabs({
            overflow: 'menu',
            kind: 'links',
            items: links,
            modelValue: 'alerts',
        });
        await flushPromises();
        expect(menuButton()!.getAttribute('aria-label')).toBe('Alerts, 3');
        await wrapper.get('[data-testid="tabs-menu"]').trigger('click');
        await flushPromises();
        const current = row('alerts')!;
        expect(current.tagName).toBe('A');
        expect(current.getAttribute('href')).toBe('/jobs/7/alerts');
        expect(current.getAttribute('aria-current')).toBe('page');
        expect(current.querySelector('svg')).not.toBeNull();
        expect(row('work')!.querySelector('svg')).toBeNull();
        expect(row('work')!.hasAttribute('aria-current')).toBe(false);
        row('history')!.addEventListener('click', (event) => event.preventDefault());
        row('history')!.click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(row('history')).toBeNull();
        expect(menuButton()!.getAttribute('aria-expanded')).toBe('false');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });
});

describe('Tabs, the bar hook', () => {
    const bar = (wrapper: VueWrapper) => wrapper.find('[data-slot="tabs-bar"]');

    it('names the bar in both variants, around the tab list', () => {
        const underline = mountTabs();
        expect(bar(underline).exists()).toBe(true);
        expect(bar(underline).find('[data-slot="tabs-list"]').exists()).toBe(true);
        expect(bar(underline).classes()).toEqual(['border-border', 'border-b']);
        const pill = mountTabs({ variant: 'pill' });
        expect(bar(pill).exists()).toBe(true);
        expect(bar(pill).classes()).toEqual([]);
    });

    it('merges barClass after its own classes', () => {
        const underline = mountTabs({ barClass: 'mb-3' });
        expect(bar(underline).classes()).toEqual(['border-border', 'border-b', 'mb-3']);
        const pill = mountTabs({ variant: 'pill', barClass: 'mb-3' });
        expect(bar(pill).classes()).toEqual(['mb-3']);
    });

    it('lets a consumer class replace the rule', () => {
        const wrapper = mountTabs({ barClass: 'border-b-0' });
        expect(bar(wrapper).classes()).toEqual(['border-border', 'border-b-0']);
    });

    it('draws no bar and applies no class in the menu', async () => {
        stubMatchMedia(false);
        const wrapper = mountTabs({ overflow: 'menu', barClass: 'mb-3' });
        await flushPromises();
        expect(bar(wrapper).exists()).toBe(false);
        expect(document.body.querySelector('.mb-3')).toBeNull();
    });
});
