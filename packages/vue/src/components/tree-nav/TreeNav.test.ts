import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, provide, ref, shallowReactive } from 'vue';
import { createLinkDoor } from '../../linkDoor';
import type { RowMenuAction } from '../row-actions/rowActions';
import { NAV_COLLAPSED, NAV_COUNTS, NAV_DRAWER } from '../nav/navRegistry';
import TreeNav from './TreeNav.vue';

// Every element core's menu registry holds, so a suite can see a row registered and withdrawn.
const menuTargets = vi.hoisted(() => new Set<Element>());
vi.mock('@noix-dev/brix-core', async (importOriginal) => {
    const core = await importOriginal<typeof import('@noix-dev/brix-core')>();
    return {
        ...core,
        registerMenuTarget: (...args: Parameters<typeof core.registerMenuTarget>) => {
            const release = core.registerMenuTarget(...args);
            menuTargets.add(args[0]);
            return () => {
                menuTargets.delete(args[0]);
                release();
            };
        },
    };
});
import type { TreeNavHandle, TreeNavRow } from './types';

const Glyph = defineComponent({ render: () => h('svg', { 'data-testid': 'glyph' }) });

// The front desk's folders, as the approved page draws them.
const FRONT_DESK: TreeNavRow[] = [
    { key: 'inbox', label: 'Inbox', to: '/mail/inbox', count: 12, strong: true, icon: Glyph },
    { key: 'drafts', label: 'Drafts', to: '/mail/drafts', count: 2, icon: Glyph },
    { key: 'sent', label: 'Sent', to: '/mail/sent' },
    { key: 'suppliers', label: 'Suppliers', to: '/mail/suppliers', icon: Glyph },
    { key: 'tyres', parentKey: 'suppliers', label: 'Tyres', to: '/mail/tyres', count: 4 },
    { key: 'brakes', parentKey: 'suppliers', label: 'Brakes and cables', to: '/mail/brakes' },
    { key: 'frames', parentKey: 'suppliers', label: 'Frame builders', to: '/mail/frames' },
    { key: 'lugs', parentKey: 'frames', label: 'Lugs', to: '/mail/lugs', count: 1 },
    { key: 'customers', label: 'Customers', to: '/mail/customers' },
    { key: 'warranty', parentKey: 'customers', label: 'Warranty', to: '/mail/warranty' },
    {
        key: 'w2026',
        parentKey: 'warranty',
        label: '2026',
        to: '/mail/w2026',
        count: 1,
        countTone: 'danger',
    },
    { key: 'trash', label: 'Trash' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    // Ends a key's held `contextmenu` (core's holdKeyContextmenu), which outlives its test.
    document.dispatchEvent(new Event('pointerdown'));
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.useRealTimers();
});

interface Options {
    props?: Record<string, unknown>;
    provide?: Record<symbol, unknown>;
    plugins?: unknown[];
    slots?: Record<string, unknown>;
}

function draw(options: Options = {}) {
    const open = ref<string[]>((options.props?.open as string[] | undefined) ?? []);
    const Host = defineComponent({
        setup() {
            for (const symbol of Object.getOwnPropertySymbols(options.provide ?? {})) {
                provide(symbol, options.provide![symbol]);
            }
            return () =>
                h(
                    TreeNav,
                    {
                        rows: FRONT_DESK,
                        'aria-label': 'Front desk',
                        ...options.props,
                        open: open.value,
                        'onUpdate:open': (next: string[]) => {
                            open.value = next;
                        },
                    },
                    options.slots as never,
                );
        },
    });
    const wrapper = mount(Host, {
        attachTo: document.body,
        global: { plugins: (options.plugins ?? []) as never[] },
    });
    mounted.push(wrapper);
    return { wrapper, open, tree: wrapper.findComponent(TreeNav) };
}

const row = (key: string): HTMLElement => {
    const found = [...document.querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]')].find(
        (el) => el.querySelector('[data-slot="tree-nav-label"]')?.textContent === key,
    );
    if (found === undefined) throw new Error(`no row named ${key}`);
    return found;
};
const names = (): string[] =>
    [...document.querySelectorAll('[data-slot="tree-nav-row"]')].map(
        (el) =>
            el.querySelector('[data-slot="tree-nav-label"]')?.textContent ??
            el.getAttribute('title') ??
            '',
    );
const press = (el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(event);
    return event;
};
const click = (el: Element): MouseEvent => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    el.dispatchEvent(event);
    return event;
};
/** A drag event jsdom can carry: an Event with a `dataTransfer` defined on it. */
function drag(type: string, el: Element, related: Element | null = null): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: { dropEffect: 'move', types: ['text/plain'], getData: () => 'Rim tape' },
    });
    Object.defineProperty(event, 'relatedTarget', { value: related });
    el.dispatchEvent(event);
    return event;
}
const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
};

/**
 * Runs `scroll` with every element 40px higher, as a scroll of the page or of a box leaves them. A
 * row menu closes only once its anchor has moved (#371), and jsdom lays nothing out.
 */
function whileMoved(scroll: () => void): void {
    const own = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
        const { left, top, width, height } = own.call(this);
        return new DOMRect(left, top - 40, width, height);
    };
    try {
        scroll();
    } finally {
        Element.prototype.getBoundingClientRect = own;
    }
}

describe('TreeNav', () => {
    // Fails if: the roles or the tree's positions drift from the tree view pattern.
    it('draws a tree of treeitems with their level, place and state', async () => {
        draw({ props: { open: ['suppliers'] } });
        const root = document.querySelector('[data-slot="tree-nav"]')!;
        expect(root.tagName).toBe('UL');
        expect(root.getAttribute('role')).toBe('tree');
        expect(root.getAttribute('aria-label')).toBe('Front desk');
        expect(root.className).toBe('grid grid-cols-[minmax(0,1fr)] gap-px');
        expect(names()).toEqual([
            'Inbox',
            'Drafts',
            'Sent',
            'Suppliers',
            'Tyres',
            'Brakes and cables',
            'Frame builders',
            'Customers',
            'Trash',
        ]);
        expect(row('Inbox').parentElement!.getAttribute('role')).toBe('none');
        expect(row('Inbox').getAttribute('role')).toBe('treeitem');
        expect(row('Inbox').tagName).toBe('A');
        expect(row('Inbox').getAttribute('href')).toBe('/mail/inbox');
        const suppliers = row('Suppliers');
        expect(suppliers.getAttribute('aria-level')).toBe('1');
        expect(suppliers.getAttribute('aria-setsize')).toBe('6');
        expect(suppliers.getAttribute('aria-posinset')).toBe('4');
        expect(suppliers.getAttribute('aria-expanded')).toBe('true');
        const group = document.getElementById(suppliers.getAttribute('aria-owns')!)!;
        expect(group.getAttribute('role')).toBe('group');
        expect(group.dataset.slot).toBe('tree-nav-group');
        expect(group.parentElement).toBe(suppliers.parentElement);
        expect(row('Frame builders').getAttribute('aria-level')).toBe('2');
        expect(row('Frame builders').getAttribute('aria-expanded')).toBe('false');
        expect(row('Frame builders').getAttribute('aria-owns')).toBeNull();
        expect(row('Sent').getAttribute('aria-expanded')).toBeNull();
        expect(row('Trash').tagName).toBe('DIV');
        expect(document.querySelector('[aria-selected]')).toBeNull();
    });

    // Fails if: the depth steps stop following the navigation row's.
    it('draws a row at the navigation row’s depth, and an unread name in bold', () => {
        draw({ props: { open: ['suppliers', 'frames'] } });
        expect(row('Suppliers').className).toContain('h-[31px]');
        expect(row('Tyres').className).toContain('h-[28px]');
        expect(row('Lugs').className).toContain('h-[27px]');
        expect(row('Inbox').querySelector('[data-slot="tree-nav-label"]')!.className).toContain(
            'font-bold',
        );
        expect(
            row('Drafts').querySelector('[data-slot="tree-nav-label"]')!.className,
        ).not.toContain('font-bold');
        // A leaf beside folders keeps the chevron's box, empty, so the names line up.
        expect(row('Sent').firstElementChild!.getAttribute('data-slot')).toBe(
            'tree-nav-toggle-spacer',
        );
        expect(row('Sent').firstElementChild!.className).toContain('size-[15px]');
        expect(row('Suppliers').querySelector('[data-slot="tree-nav-toggle"]')).not.toBeNull();
    });

    // Fails if: the current row loses its look, its mark for assistive technology, or its folders.
    it('marks the current row and opens the folders that hold it, once', async () => {
        const { open } = draw({ props: { current: 'lugs' } });
        await settle();
        expect(open.value).toEqual(['suppliers', 'frames']);
        const lugs = row('Lugs');
        expect(lugs.getAttribute('aria-current')).toBe('page');
        expect(lugs.className).toContain('text-primary-on-wash');
        expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
        // Shut by hand afterwards, it stays shut.
        open.value = [];
        await settle();
        expect(open.value).toEqual([]);
    });

    // Fails if: a count stops being capped, toned, spoken or summed as the page draws it.
    it('draws counts, a shut folder’s sum and what a screen reader hears', async () => {
        draw({ props: { countCap: 9 } });
        const inbox = row('Inbox');
        const pill = inbox.querySelector('[data-slot="tree-nav-count"]')!;
        expect(pill.textContent).toBe('9+');
        expect(pill.getAttribute('aria-hidden')).toBe('true');
        expect(pill.className).toContain('bg-muted');
        expect(inbox.querySelector('.sr-only')!.textContent).toBe('12');
        const suppliers = row('Suppliers');
        expect(suppliers.querySelector('[data-slot="tree-nav-count"]')!.textContent).toBe('5');
        expect(suppliers.querySelector('.sr-only')!.textContent).toBe(
            'In this folder and its sub-folders: 5',
        );
        const customers = row('Customers');
        expect(customers.querySelector('[data-slot="tree-nav-count"]')!.className).toContain(
            'bg-destructive',
        );
        expect(row('Sent').querySelector('[data-slot="tree-nav-count"]')).toBeNull();
    });

    // Fails if: `sumShut: false` still sums, or the default cap is not 99.
    it('draws a shut folder’s own count without `sumShut`, and caps at 99 by default', () => {
        draw({
            props: {
                sumShut: false,
                rows: [...FRONT_DESK, { key: 'junk', label: 'Junk', count: 140 }],
            },
        });
        expect(row('Suppliers').querySelector('[data-slot="tree-nav-count"]')).toBeNull();
        expect(row('Junk').querySelector('[data-slot="tree-nav-count"]')!.textContent).toBe('99+');
    });

    // Fails if: a press on the chevron follows the row's link, or the chevron stops toggling.
    it('opens and shuts a folder from its chevron and never follows the link', async () => {
        const navigate = vi.fn();
        const { open } = draw({
            plugins: [createLinkDoor({ navigate, href: (to) => String(to) })],
        });
        const toggle = row('Suppliers').querySelector('[data-slot="tree-nav-toggle"]')!;
        expect(toggle.getAttribute('aria-hidden')).toBe('true');
        const event = click(toggle);
        expect(event.defaultPrevented).toBe(true);
        await settle();
        expect(open.value).toEqual(['suppliers']);
        expect(navigate).not.toHaveBeenCalled();
        click(row('Suppliers').querySelector('[data-slot="tree-nav-toggle"]')!);
        await settle();
        expect(open.value).toEqual([]);
        // The name follows.
        click(row('Suppliers').querySelector('[data-slot="tree-nav-label"]')!);
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toBe('/mail/suppliers');
    });

    // Fails if: a row without a link stops telling the caller it was pressed.
    it('emits select for a row without a link, on a press and on Enter', async () => {
        const { tree } = draw();
        click(row('Trash'));
        press(row('Trash'), 'Enter');
        press(row('Inbox'), 'Enter');
        expect(tree.emitted('select')).toEqual([['trash'], ['trash']]);
    });

    // Fails if: a drawn row is not brought into view, or a row that is not drawn is said to be there.
    it('goes to a row by its key, and says when it is not drawn', async () => {
        const scrolled: Element[] = [];
        const own = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function (this: Element) {
            scrolled.push(this);
        };
        try {
            const { tree, open } = draw();
            const handle = () => tree.vm as unknown as TreeNavHandle;
            expect(handle().revealRow('tyres')).toBe(false);
            expect(handle().revealRow('nowhere', { focus: true })).toBe(false);
            expect(scrolled).toEqual([]);
            open.value = ['suppliers'];
            await nextTick();
            expect(handle().revealRow('tyres')).toBe(true);
            expect(scrolled).toEqual([row('Tyres')]);
            expect(document.activeElement).toBe(document.body);
            handle().revealRow('brakes', { focus: true });
            await nextTick();
            expect(document.activeElement).toBe(row('Brakes and cables'));
            expect(row('Brakes and cables').tabIndex).toBe(0);
            expect(
                document.querySelectorAll('[data-slot="tree-nav-row"][tabindex="0"]').length,
            ).toBe(1);
            expect(handle().list).toBe(document.querySelector('[data-slot="tree-nav"]'));
        } finally {
            Element.prototype.scrollIntoView = own;
        }
    });

    // Fails if: the one tab stop is not the current row, the row focused last, or the first.
    it('keeps one tab stop: the current row, else the last focused, else the first', async () => {
        const first = draw();
        const stops = () =>
            [...document.querySelectorAll('[data-slot="tree-nav-row"][tabindex="0"]')].map(
                (el) => el.querySelector('[data-slot="tree-nav-label"]')!.textContent,
            );
        expect(stops()).toEqual(['Inbox']);
        row('Sent').focus();
        await settle();
        expect(stops()).toEqual(['Sent']);
        first.wrapper.unmount();
        mounted.splice(0);
        draw({ props: { current: 'drafts' } });
        await settle();
        expect(stops()).toEqual(['Drafts']);
    });

    // Fails if: a key of the tree view pattern does the wrong thing, or an end does not clamp.
    it('moves, opens, enters, shuts and climbs with the keys, and clamps at both ends', async () => {
        const { open } = draw();
        row('Inbox').focus();
        expect(press(row('Inbox'), 'ArrowUp').defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(row('Inbox'));
        press(row('Inbox'), 'ArrowDown');
        expect(document.activeElement).toBe(row('Drafts'));
        press(row('Drafts'), 'End');
        expect(document.activeElement).toBe(row('Trash'));
        press(row('Trash'), 'ArrowDown');
        expect(document.activeElement).toBe(row('Trash'));
        press(row('Trash'), 'Home');
        expect(document.activeElement).toBe(row('Inbox'));
        row('Suppliers').focus();
        press(row('Suppliers'), 'ArrowRight');
        await settle();
        expect(open.value).toEqual(['suppliers']);
        press(row('Suppliers'), 'ArrowRight');
        expect(document.activeElement).toBe(row('Tyres'));
        press(row('Tyres'), 'ArrowRight');
        expect(document.activeElement).toBe(row('Tyres'));
        press(row('Tyres'), 'ArrowLeft');
        expect(document.activeElement).toBe(row('Suppliers'));
        press(row('Suppliers'), 'ArrowLeft');
        await settle();
        expect(open.value).toEqual([]);
        // A shut top row: nothing, and the key is still the tree's.
        expect(press(row('Suppliers'), 'ArrowLeft').defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(row('Suppliers'));
    });

    // Fails if: the horizontal keys stop following a right-to-left page.
    it('reverses ArrowLeft and ArrowRight in a right-to-left page', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            const { open } = draw();
            row('Suppliers').focus();
            press(row('Suppliers'), 'ArrowLeft');
            await settle();
            expect(open.value).toEqual(['suppliers']);
            press(row('Suppliers'), 'ArrowRight');
            await settle();
            expect(open.value).toEqual([]);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    // Fails if: `*` stops opening the siblings, or a held key opens.
    it('opens every shut sibling with *, and a held key never opens', async () => {
        const { open } = draw();
        row('Suppliers').focus();
        press(row('Suppliers'), 'ArrowRight', { repeat: true });
        await settle();
        expect(open.value).toEqual([]);
        press(row('Suppliers'), '*');
        await settle();
        expect(open.value).toEqual(['suppliers', 'customers']);
    });

    // Fails if: an arrow with a modifier is taken from the browser.
    it('leaves an arrow, Home or End with Alt, Ctrl or Meta to the browser', () => {
        draw();
        row('Inbox').focus();
        for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
            expect(press(row('Inbox'), 'ArrowDown', init).defaultPrevented).toBe(false);
            expect(press(row('Inbox'), 'End', init).defaultPrevented).toBe(false);
        }
        expect(document.activeElement).toBe(row('Inbox'));
    });

    // Fails if: type-ahead stops matching a prefix, wrapping, or forgetting after half a second.
    it('moves to a name by its first letters, and forgets them after half a second', () => {
        vi.useFakeTimers();
        draw();
        row('Inbox').focus();
        press(row('Inbox'), 's');
        expect(document.activeElement).toBe(row('Sent'));
        press(row('Sent'), 'U');
        expect(document.activeElement).toBe(row('Suppliers'));
        press(row('Suppliers'), 'p');
        expect(document.activeElement).toBe(row('Suppliers'));
        vi.advanceTimersByTime(500);
        // A space outside a prefix is not the tree's.
        expect(press(row('Suppliers'), ' ').defaultPrevented).toBe(false);
        press(row('Suppliers'), 'd');
        expect(document.activeElement).toBe(row('Drafts'));
        // It wraps round once.
        vi.advanceTimersByTime(500);
        press(row('Drafts'), 'i');
        expect(document.activeElement).toBe(row('Inbox'));
    });

    // Fails if: shutting a folder that holds the focus leaves it on nothing.
    it('hands the focus to a folder that shuts over it', async () => {
        draw({ props: { open: ['suppliers'] } });
        row('Tyres').focus();
        click(row('Suppliers').querySelector('[data-slot="tree-nav-toggle"]')!);
        await settle();
        expect(document.activeElement).toBe(row('Suppliers'));
    });

    // Fails if: a disabled row follows, selects, loses its focus or its chevron.
    it('fades a disabled row, keeps it focusable and openable, and lets it do nothing else', async () => {
        const rows = FRONT_DESK.map((each) =>
            each.key === 'suppliers' || each.key === 'trash' ? { ...each, disabled: true } : each,
        );
        const { open, tree } = draw({ props: { rows } });
        const suppliers = row('Suppliers');
        expect(suppliers.tagName).toBe('DIV');
        expect(suppliers.getAttribute('aria-disabled')).toBe('true');
        expect(suppliers.className).toContain('opacity-50');
        expect(suppliers.getAttribute('tabindex')).toBe('-1');
        click(suppliers.querySelector('[data-slot="tree-nav-toggle"]')!);
        await settle();
        expect(open.value).toEqual(['suppliers']);
        click(row('Trash'));
        press(row('Trash'), 'Enter');
        expect(tree.emitted('select')).toBeUndefined();
    });

    // Fails if: the kebab is drawn without actions, or the menu does not open with the row's.
    it('opens a row’s menu from its kebab, a right-click and Shift+F10', async () => {
        const rename = vi.fn();
        const actions = (each: TreeNavRow): RowMenuAction[] =>
            each.key === 'sent' ? [] : [{ label: `Rename ${each.label}`, handler: rename }];
        draw({ props: { actions } });
        expect(row('Sent').querySelector('[data-slot="tree-nav-more"]')).toBeNull();
        const more = row('Drafts').querySelector('[data-slot="tree-nav-more"]')!;
        expect(more.getAttribute('aria-hidden')).toBe('true');
        expect(row('Drafts').querySelector('[data-slot="tree-nav-count"]')!.className).toContain(
            'group-hover/tree-nav-row:hidden',
        );
        expect(click(more).defaultPrevented).toBe(true);
        await settle();
        expect(document.querySelector('[role="menuitem"]')!.textContent).toContain('Rename Drafts');
        expect(row('Drafts').hasAttribute('data-menu-open')).toBe(true);
        press(document.querySelector('[role="menuitem"]')!, 'Escape');
        await settle();
        expect(document.querySelector('[role="menu"]')).toBeNull();
        expect(document.activeElement).toBe(row('Drafts'));

        const context = new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            button: 2,
            clientX: 20,
            clientY: 20,
        });
        row('Inbox').dispatchEvent(context);
        expect(context.defaultPrevented).toBe(true);
        await settle();
        expect(document.querySelector('[role="menuitem"]')!.textContent).toContain('Rename Inbox');
        press(document.querySelector('[role="menuitem"]')!, 'Escape');
        await settle();

        row('Suppliers').focus();
        // A row scrolled out of sight since it took the focus is brought back first (#371).
        const shown = vi.fn();
        row('Suppliers').scrollIntoView = shown;
        expect(press(row('Suppliers'), 'F10', { shiftKey: true }).defaultPrevented).toBe(true);
        expect(shown).toHaveBeenCalledWith({ block: 'nearest' });
        await settle();
        expect(document.querySelector('[role="menuitem"]')!.textContent).toContain(
            'Rename Suppliers',
        );
        press(document.querySelector('[role="menuitem"]')!, 'Escape');
        await settle();
        // A row whose list is empty keeps the browser's menu.
        document.dispatchEvent(new Event('pointerdown'));
        const plain = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        row('Sent').dispatchEvent(plain);
        expect(plain.defaultPrevented).toBe(false);
    });

    // Fails if: the current row's kebab is not drawn where there is no hover.
    it('draws the current row’s kebab after its count where there is no hover', () => {
        draw({
            props: { current: 'inbox', actions: () => [{ label: 'Rename', handler: vi.fn() }] },
        });
        const more = row('Inbox').querySelector('[data-slot="tree-nav-more"]')!;
        expect(more.className).toContain('[@media(hover:none)]:grid');
        expect(more.className).toContain('ms-0.5');
        expect(row('Drafts').querySelector('[data-slot="tree-nav-more"]')!.className).not.toContain(
            '[@media(hover:none)]:grid',
        );
    });

    // Fails if: a cut name gets no tooltip, or a name that fits gets one.
    it('offers a tooltip only while the name is cut short', async () => {
        draw();
        const label = row('Drafts').querySelector<HTMLElement>('[data-slot="tree-nav-label"]')!;
        Object.defineProperty(label, 'scrollWidth', { configurable: true, value: 300 });
        Object.defineProperty(label, 'clientWidth', { configurable: true, value: 120 });
        row('Drafts').dispatchEvent(new Event('pointerenter'));
        row('Inbox').dispatchEvent(new Event('pointerenter'));
        await settle();
        const tree = mounted[0]!.findComponent(TreeNav);
        const tips = tree.findAllComponents({ name: 'Tooltip' });
        const disabled = tips.map((tip) => tip.props('disabled'));
        expect(disabled[1]).toBe(false);
        expect(disabled[0]).toBe(true);
    });

    // Fails if: a refusal draws a mark, an acceptance draws none, or the drop is not emitted.
    it('marks a row that takes a drop, refuses quietly, and emits the drop', async () => {
        const canDrop = vi.fn((each: TreeNavRow) => each.key !== 'sent');
        const { tree } = draw({ props: { canDrop } });
        const enter = drag(
            'dragenter',
            row('Drafts').querySelector('[data-slot="tree-nav-label"]')!,
        );
        expect(canDrop).toHaveBeenCalledTimes(1);
        expect(enter.defaultPrevented).toBe(true);
        const over = drag('dragover', row('Drafts'));
        expect(over.defaultPrevented).toBe(true);
        expect(canDrop).toHaveBeenCalledTimes(2);
        await settle();
        expect(row('Drafts').className).toContain('outline-dashed');
        const refused = drag('dragover', row('Sent'));
        expect(refused.defaultPrevented).toBe(false);
        expect((refused as unknown as DragEvent).dataTransfer!.dropEffect).toBe('none');
        await settle();
        expect(document.querySelector('.outline-dashed')).toBeNull();
        drag('dragover', row('Drafts'));
        const drop = drag('drop', row('Drafts'));
        expect(drop.defaultPrevented).toBe(true);
        await settle();
        expect(tree.emitted('drop')![0]![0]).toMatchObject({ key: 'drafts', event: drop });
        expect(document.querySelector('.outline-dashed')).toBeNull();
    });

    // Fails if: a shut folder under the drag does not open, or what it opened does not shut again.
    it('opens a shut folder after 700 ms under the drag, shuts it on leaving, keeps it on a drop', async () => {
        vi.useFakeTimers();
        const { open } = draw({ props: { canDrop: () => true } });
        drag('dragenter', row('Suppliers'));
        vi.advanceTimersByTime(699);
        expect(open.value).toEqual([]);
        vi.advanceTimersByTime(1);
        expect(open.value).toEqual(['suppliers']);
        drag('dragleave', row('Suppliers'), document.body);
        vi.advanceTimersByTime(1);
        expect(open.value).toEqual([]);
        drag('dragenter', row('Customers'));
        vi.advanceTimersByTime(700);
        expect(open.value).toEqual(['customers']);
        drag('drop', row('Customers'));
        expect(open.value).toEqual(['customers']);
        // A drag that moves on before the time is up opens nothing.
        drag('dragenter', row('Suppliers'));
        vi.advanceTimersByTime(400);
        drag('dragover', row('Inbox'));
        vi.advanceTimersByTime(700);
        expect(open.value).toEqual(['customers']);
    });

    // Fails if: a row takes a drop where the page says none does.
    it('takes no drop on a disabled row, in the rail or in a drawer', () => {
        const canDrop = vi.fn(() => true);
        const rows = FRONT_DESK.map((each) =>
            each.key === 'drafts' ? { ...each, disabled: true } : each,
        );
        draw({ props: { rows, canDrop } });
        expect(drag('dragover', row('Drafts')).defaultPrevented).toBe(false);
        expect(canDrop).not.toHaveBeenCalled();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        draw({ props: { canDrop }, provide: { [NAV_DRAWER as symbol]: ref(true) } });
        expect(drag('dragover', row('Inbox')).defaultPrevented).toBe(false);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        draw({ props: { canDrop }, provide: { [NAV_COLLAPSED as symbol]: ref(true) } });
        const cell = document.querySelector('[data-slot="tree-nav-row"]')!;
        expect(drag('dragover', cell).defaultPrevented).toBe(false);
        expect(canDrop).not.toHaveBeenCalled();
    });

    // Fails if: the rail draws a nested row, a row with no icon, or a row with no name.
    it('draws the top rows with an icon in the rail, flat and named', () => {
        draw({ provide: { [NAV_COLLAPSED as symbol]: ref(true) } });
        const cells = [...document.querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]')];
        expect(cells.map((cell) => cell.getAttribute('title'))).toEqual([
            'Inbox',
            'Drafts',
            'Suppliers',
        ]);
        expect(cells.map((cell) => cell.getAttribute('aria-label'))).toEqual([
            'Inbox, 12',
            'Drafts, 2',
            'Suppliers, In this folder and its sub-folders: 5',
        ]);
        expect(cells[2]!.getAttribute('aria-level')).toBe('1');
        expect(cells[2]!.getAttribute('aria-setsize')).toBe('3');
        expect(cells[2]!.getAttribute('aria-expanded')).toBeNull();
        expect(document.querySelector('[data-slot="tree-nav-toggle"]')).toBeNull();
        expect(document.querySelector('[data-slot="tree-nav-label"]')).toBeNull();
        expect(cells[0]!.className).toContain('w-[38px]');
        // A neutral count is a dot on the icon.
        expect(cells[0]!.querySelector('.rounded-full')!.className).toContain(
            'bg-muted-foreground',
        );
    });

    // Fails if: the tree's counts stop reaching the column's `waiting`.
    it('adds its counts to the column’s waiting', async () => {
        const seen: number[] = [];
        draw({
            provide: {
                [NAV_COUNTS as symbol]: {
                    register(count: { value: number }) {
                        seen.push(count.value);
                        return () => undefined;
                    },
                },
            },
        });
        expect(seen).toEqual([20]);
    });

    // Fails if: a glyph from the slot is not drawn in the icon box.
    it('draws the icon slot in place of a row’s icon', () => {
        draw({
            props: { rows: [{ key: 'inbox', label: 'Inbox' }] },
            slots: { icon: ({ row: each }: { row: TreeNavRow }) => h('i', each.key) },
        });
        expect(row('Inbox').querySelector('[data-slot="tree-nav-icon"]')!.textContent).toBe(
            'inbox',
        );
    });
    // Fails if: `*` with nothing to open starts a type-ahead prefix that swallows the next letter.
    it('does nothing on * when no sibling is shut, and starts no prefix', () => {
        vi.useFakeTimers();
        draw({ props: { open: ['suppliers', 'frames'] } });
        row('Tyres').focus();
        expect(press(row('Tyres'), '*').defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(row('Tyres'));
        press(row('Tyres'), 'b');
        expect(document.activeElement).toBe(row('Brakes and cables'));
    });

    // Fails if: a focused row that leaves the data drops the focus to the page.
    it('hands the focus of a removed row to its next sibling, else the one before, else its parent', async () => {
        const props = shallowReactive<Record<string, unknown>>({
            rows: FRONT_DESK,
            open: ['suppliers', 'customers'],
        });
        draw({ props });
        const without = (...gone: string[]) =>
            (props.rows as TreeNavRow[]).filter((each) => !gone.includes(each.key));
        row('Brakes and cables').focus();
        props.rows = without('brakes');
        await settle();
        expect(document.activeElement).toBe(row('Frame builders'));
        props.rows = without('frames', 'lugs');
        await settle();
        expect(document.activeElement).toBe(row('Tyres'));
        props.rows = without('tyres');
        await settle();
        expect(document.activeElement).toBe(row('Suppliers'));
        props.rows = without('suppliers');
        await settle();
        expect(document.activeElement).toBe(row('Customers'));
        // Not when the focus is elsewhere.
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.focus();
        props.rows = without('customers', 'warranty', 'w2026');
        await settle();
        expect(document.activeElement).toBe(outside);
    });

    // Fails if: the current row stays hidden when the rows arrive after it is named.
    it('opens the current row’s folders when the rows arrive later', async () => {
        const props = shallowReactive<Record<string, unknown>>({ rows: [], current: 'lugs' });
        const { open } = draw({ props });
        await settle();
        expect(open.value).toEqual([]);
        props.rows = FRONT_DESK;
        await settle();
        expect(open.value).toEqual(['suppliers', 'frames']);
        // Once: a folder shut afterwards stays shut through a new copy of the same rows.
        click(row('Suppliers').querySelector('[data-slot="tree-nav-toggle"]')!);
        await settle();
        props.rows = [...FRONT_DESK];
        await settle();
        expect(open.value).toEqual(['frames']);
    });

    // Fails if: a row drawn by the tree's own open change is not a menu target, or a gone one is.
    it('registers the rows an uncontrolled open change draws as menu targets, and withdraws them', async () => {
        const wrapper = mount(TreeNav, {
            props: {
                rows: FRONT_DESK,
                'aria-label': 'Front desk',
                actions: () => [{ label: 'Rename', handler: vi.fn() }],
            },
            attachTo: document.body,
        });
        mounted.push(wrapper as VueWrapper);
        await settle();
        expect(menuTargets.has(row('Inbox'))).toBe(true);
        click(row('Suppliers').querySelector('[data-slot="tree-nav-toggle"]')!);
        await settle();
        const tyres = row('Tyres');
        expect(menuTargets.has(tyres)).toBe(true);
        click(row('Suppliers').querySelector('[data-slot="tree-nav-toggle"]')!);
        await settle();
        expect(tyres.isConnected).toBe(false);
        expect(menuTargets.has(tyres)).toBe(false);
    });

    // Fails if: a crossing in the order the drag model fires it (enter the new element, then
    // leave the old one, naming nothing) ends the drag.
    it('keeps the mark, the timer and the opened folders through crossings in the model’s order', async () => {
        vi.useFakeTimers();
        const { open } = draw({ props: { canDrop: () => true } });
        drag('dragenter', row('Suppliers'));
        vi.advanceTimersByTime(700);
        expect(open.value).toEqual(['suppliers']);
        await nextTick();
        drag('dragenter', row('Tyres').querySelector('[data-slot="tree-nav-label"]')!);
        drag('dragleave', row('Suppliers'));
        // A task passes before the next dragover, as in a browser.
        vi.advanceTimersByTime(1);
        expect(open.value).toEqual(['suppliers']);
        drag('dragover', row('Tyres'));
        await nextTick();
        expect(row('Tyres').className).toContain('outline-dashed');
        // Across a row's own parts: the timer runs on.
        drag('dragenter', row('Customers'));
        drag('dragleave', row('Tyres').querySelector('[data-slot="tree-nav-label"]')!);
        vi.advanceTimersByTime(400);
        drag('dragenter', row('Customers').querySelector('[data-slot="tree-nav-label"]')!);
        drag('dragleave', row('Customers'));
        vi.advanceTimersByTime(300);
        expect(open.value).toEqual(['suppliers', 'customers']);
        // The last leave, out of the tree: everything ends.
        drag('dragleave', row('Customers').querySelector('[data-slot="tree-nav-label"]')!);
        vi.advanceTimersByTime(1);
        expect(open.value).toEqual([]);
    });

    // Fails if: an engine that fires a crossing's leave before its enter, naming nothing, ends the
    // drag there.
    it('keeps the mark, the timer and the opened folders through crossings in the reverse order', async () => {
        vi.useFakeTimers();
        const { open } = draw({ props: { canDrop: () => true } });
        drag('dragenter', row('Suppliers'));
        vi.advanceTimersByTime(700);
        expect(open.value).toEqual(['suppliers']);
        await nextTick();
        // Into the opened folder, the engine naming no element.
        drag('dragleave', row('Suppliers'));
        drag('dragenter', row('Tyres').querySelector('[data-slot="tree-nav-label"]')!);
        vi.advanceTimersByTime(1);
        expect(open.value).toEqual(['suppliers']);
        // Across a row's own parts: the timer runs on.
        drag('dragleave', row('Tyres').querySelector('[data-slot="tree-nav-label"]')!);
        drag('dragenter', row('Customers'));
        vi.advanceTimersByTime(400);
        drag('dragleave', row('Customers'));
        drag('dragenter', row('Customers').querySelector('[data-slot="tree-nav-label"]')!);
        vi.advanceTimersByTime(300);
        expect(open.value).toEqual(['suppliers', 'customers']);
        await vi.runOnlyPendingTimersAsync();
        expect(row('Customers').className).toContain('outline-dashed');
        // Out of the tree, the engine again naming nothing: everything ends.
        drag('dragleave', row('Customers').querySelector('[data-slot="tree-nav-label"]')!);
        vi.advanceTimersByTime(1);
        expect(open.value).toEqual([]);
        await vi.runOnlyPendingTimersAsync();
        expect(document.querySelector('.outline-dashed')).toBeNull();
    });

    // Fails if: a cancelled drag (Escape, or a drop elsewhere) keeps what it opened.
    it('shuts what a drag opened when it ends anywhere else, and keeps it on a drop', async () => {
        vi.useFakeTimers();
        const { open, tree } = draw({ props: { canDrop: () => true } });
        drag('dragenter', row('Suppliers'));
        vi.advanceTimersByTime(700);
        expect(open.value).toEqual(['suppliers']);
        document.dispatchEvent(new Event('dragend'));
        expect(open.value).toEqual([]);
        drag('dragenter', row('Suppliers'));
        vi.advanceTimersByTime(700);
        await nextTick();
        drag('dragleave', row('Suppliers'));
        drag('dragover', row('Tyres'));
        drag('drop', row('Tyres'));
        vi.advanceTimersByTime(1);
        expect(open.value).toEqual(['suppliers']);
        expect(tree.emitted('drop')![0]![0]).toMatchObject({ key: 'tyres' });
    });

    // Fails if: a drag of the tree's own row whose dragend never came blocks every later drop.
    it('forgets its own drag once a drag that carries files arrives', () => {
        const canDrop = vi.fn(() => true);
        draw({ props: { canDrop } });
        drag('dragstart', row('Drafts'));
        expect(drag('dragover', row('Inbox')).defaultPrevented).toBe(false);
        const files = new Event('dragenter', { bubbles: true, cancelable: true });
        Object.defineProperty(files, 'dataTransfer', {
            value: { dropEffect: 'copy', types: ['Files'], getData: () => '' },
        });
        row('Inbox').dispatchEvent(files);
        expect(files.defaultPrevented).toBe(true);
        expect(canDrop).toHaveBeenCalledTimes(1);
    });

    // Fails if: a row of the tree dragged over the tree is taken as a drop from elsewhere.
    it('ignores a drag that starts on one of its own rows', () => {
        vi.useFakeTimers();
        const canDrop = vi.fn(() => true);
        const { open, tree } = draw({ props: { canDrop } });
        drag('dragstart', row('Drafts'));
        expect(drag('dragenter', row('Suppliers')).defaultPrevented).toBe(false);
        expect(drag('dragover', row('Inbox')).defaultPrevented).toBe(false);
        vi.advanceTimersByTime(700);
        expect(open.value).toEqual([]);
        expect(drag('drop', row('Inbox')).defaultPrevented).toBe(false);
        expect(canDrop).not.toHaveBeenCalled();
        expect(tree.emitted('drop')).toBeUndefined();
        drag('dragend', row('Drafts'));
        // A drag from elsewhere afterwards is taken again.
        expect(drag('dragover', row('Inbox')).defaultPrevented).toBe(true);
        expect(canDrop).toHaveBeenCalledTimes(1);
    });
});

// A row's menu is fixed to the window: a scroll that moves the row closes it, and any other
// scroll leaves it open (#191).
describe('TreeNav row menu on a scroll', () => {
    const actions = (each: TreeNavRow): RowMenuAction[] => [
        { label: `Rename ${each.label}`, handler: () => undefined },
    ];

    async function openOnInbox(): Promise<HTMLInputElement> {
        const field = document.createElement('input');
        field.value = 'a search far wider than the field it is typed into';
        document.body.appendChild(field);
        draw({ props: { actions } });
        await settle();
        field.focus();
        row('Inbox').dispatchEvent(
            new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                button: 2,
                clientX: 20,
                clientY: 20,
            }),
        );
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        return field;
    }

    // Fails if: a field beside the tree that resets its own scroll closes the menu.
    it('stays open when a field beside the tree scrolls', async () => {
        const field = await openOnInbox();
        field.dispatchEvent(new Event('scroll'));
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
    });

    // Fails if: the tree's column, or a box round it, stops closing the menu as it scrolls.
    it.each(['tree', 'box'] as const)('closes when the %s scrolls', async (which) => {
        await openOnInbox();
        const tree = document.querySelector('[data-slot="tree-nav"]')!;
        whileMoved(() =>
            (which === 'tree' ? tree : tree.parentElement!).dispatchEvent(new Event('scroll')),
        );
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
    });
});
