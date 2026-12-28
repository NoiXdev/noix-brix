import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { createLinkDoor, type LinkDoor } from '../../linkDoor';
import { menuItemHintClass, menuLabelClass } from '../menu';
import Dropdown from './Dropdown.vue';
import DropdownItems from './DropdownItems.vue';
import type { DropdownItem } from './dropdown';

// The panel is portalled to `document.body`, so every lookup reads the body, as `Menu.test.ts`
// does. Each case mounts attached and the shared teardown unmounts and empties the body.

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

type Props = Record<string, unknown>;

async function mountDropdown(items: DropdownItem[], props: Props = {}, slots = {}) {
    const wrapper = mount(Dropdown, {
        attachTo: document.body,
        props: { items, open: true, ...props },
        slots,
    });
    mounted.push(wrapper);
    await flushPromises();
    return wrapper;
}

const body = document.body;
const at = (id: string) => body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const panel = () => body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const byText = (text: string) =>
    [...body.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find((row) =>
        row.textContent?.includes(text),
    );
const tokens = (element: Element | null | undefined) => [...(element?.classList ?? [])].sort();
const split = (classes: string) => classes.split(/\s+/).filter(Boolean).sort();

async function press(element: Element | null | undefined, key: string): Promise<void> {
    element?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
}

describe('Dropdown: the six kinds', () => {
    it('draws an action as a menu item that calls its handler once', async () => {
        const handler = vi.fn();
        await mountDropdown([{ kind: 'action', label: 'Rename', handler, testid: 'rename' }]);
        expect(at('rename')?.getAttribute('role')).toBe('menuitem');
        expect(at('rename')?.getAttribute('data-slot')).toBe('menu-item');
        at('rename')?.click();
        await flushPromises();
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('draws a separator as the menu hairline', async () => {
        await mountDropdown([
            { kind: 'action', label: 'One', handler: () => {} },
            { kind: 'separator' },
            { kind: 'action', label: 'Two', handler: () => {} },
        ]);
        expect(panel()?.querySelectorAll('[data-slot="menu-separator"]')).toHaveLength(1);
    });

    it('draws a radio list whose rows report the chosen value, and only it', async () => {
        const onSelect = vi.fn();
        await mountDropdown([
            {
                kind: 'radio',
                value: 'b',
                onSelect,
                options: [
                    { value: 'a', label: 'Alpha' },
                    { value: 'b', label: 'Beta' },
                    { value: 'c', label: 'Gamma', disabled: true },
                ],
            },
        ]);
        expect(body.querySelectorAll('[role="menuitemradio"]')).toHaveLength(3);
        expect(byText('Beta')?.getAttribute('aria-checked')).toBe('true');
        expect(byText('Alpha')?.getAttribute('aria-checked')).toBe('false');
        expect(byText('Gamma')?.hasAttribute('data-disabled')).toBe(true);

        byText('Alpha')?.click();
        await flushPromises();
        expect(onSelect.mock.calls).toEqual([['a']]);
    });

    it('draws a check row that reports the flipped value', async () => {
        const off = vi.fn();
        const on = vi.fn();
        await mountDropdown([
            { kind: 'check', label: 'Parts', checked: false, onChange: off, testid: 'parts' },
            { kind: 'check', label: 'Labour', checked: true, onChange: on, testid: 'labour' },
        ]);
        expect(at('parts')?.getAttribute('role')).toBe('menuitemcheckbox');
        expect(at('parts')?.getAttribute('aria-checked')).toBe('false');
        expect(at('labour')?.getAttribute('aria-checked')).toBe('true');

        at('parts')?.click();
        await flushPromises();
        expect(off.mock.calls).toEqual([[true]]);
        expect(on).not.toHaveBeenCalled();

        at('labour')?.click();
        await flushPromises();
        expect(on.mock.calls).toEqual([[false]]);
    });

    it('draws a sub-menu whose rows are reachable and work', async () => {
        const handler = vi.fn();
        await mountDropdown([
            {
                kind: 'sub',
                label: 'Move to',
                items: [{ kind: 'action', label: 'Bench one', handler, testid: 'bench' }],
            },
        ]);
        const trigger = body.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        expect(trigger?.textContent).toContain('Move to');
        expect(at('bench')).toBeNull();

        trigger?.focus();
        await press(trigger, 'ArrowRight');
        expect(body.querySelector('[data-slot="menu-sub-content"]')).not.toBeNull();
        at('bench')?.click();
        await flushPromises();
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('draws a sub-menu as disabled when it is, and does not open it', async () => {
        await mountDropdown([
            {
                kind: 'sub',
                label: 'Move to',
                disabled: true,
                items: [{ kind: 'action', label: 'Bench one', handler: () => {}, testid: 'bench' }],
            },
        ]);
        const trigger = body.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        expect(trigger?.hasAttribute('data-disabled')).toBe(true);
        await press(trigger, 'ArrowRight');
        expect(at('bench')).toBeNull();
    });
});

describe('Dropdown: headings', () => {
    it('names the group it wraps, in the package heading look', async () => {
        await mountDropdown([
            {
                kind: 'heading',
                label: 'Sort by',
                items: [
                    { kind: 'action', label: 'Name', handler: () => {}, testid: 'name' },
                    { kind: 'action', label: 'Date', handler: () => {} },
                ],
            },
        ]);
        const group = body.querySelector<HTMLElement>('[role="group"]');
        const heading = body.querySelector<HTMLElement>(
            `[id="${group?.getAttribute('aria-labelledby')}"]`,
        );
        expect(heading?.textContent).toBe('Sort by');
        expect(tokens(heading)).toEqual(split(menuLabelClass));
        expect(group?.contains(at('name'))).toBe(true);
        expect(group?.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
    });

    it('lets two headings each name their own group', async () => {
        await mountDropdown([
            { kind: 'heading', label: 'First', items: [{ kind: 'separator' }] },
            { kind: 'heading', label: 'Second', items: [{ kind: 'separator' }] },
        ]);
        const names = [...body.querySelectorAll('[role="group"]')].map(
            (group) =>
                document.getElementById(group.getAttribute('aria-labelledby') ?? '')?.textContent,
        );
        expect(names).toEqual(['First', 'Second']);
    });
});

// The hint is a row's description, so it must not be its name as well: a name taken from the
// row's content read the label and the hint, and a screen reader read the hint twice. A hinted
// row is named by its label (`aria-labelledby`). Without a DOM accessibility library in this
// package, the name is computed by the rule that applies: `aria-labelledby` wins over the content.
const textOf = (ids: string | null): string =>
    (ids ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent?.trim())
        .join(' ');

describe('Dropdown: a hinted row is named by its label alone', () => {
    it('on action and link rows, enabled and disabled', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Rename', handler: () => {}, hint: 'F2', testid: 'rename' },
            {
                kind: 'action',
                label: 'Delete',
                handler: () => {},
                disabled: true,
                hint: 'Closed jobs only',
                testid: 'delete',
            },
            { kind: 'link', label: 'Manual', href: '/manual', hint: 'PDF', testid: 'manual' },
            {
                kind: 'link',
                label: 'Invoice',
                href: '/invoice',
                disabled: true,
                hint: 'Not sent yet',
                testid: 'invoice',
            },
        ]);
        for (const [testid, name, hint] of [
            ['rename', 'Rename', 'F2'],
            ['delete', 'Delete', 'Closed jobs only'],
            ['manual', 'Manual', 'PDF'],
            ['invoice', 'Invoice', 'Not sent yet'],
        ] as const) {
            const row = at(testid)!;
            expect(row.hasAttribute('aria-label'), testid).toBe(false);
            expect(textOf(row.getAttribute('aria-labelledby')), testid).toBe(name);
            expect(textOf(row.getAttribute('aria-describedby')), testid).toBe(hint);
        }
    });

    it('leaves a row with no hint named by its content', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Rename', handler: () => {}, testid: 'rename' },
        ]);
        expect(at('rename')!.hasAttribute('aria-labelledby')).toBe(false);
    });
});

describe('Dropdown: an action row', () => {
    it('draws its hint with the package hint look and describes the row by it', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Rename', handler: () => {}, hint: 'F2', testid: 'rename' },
        ]);
        const row = at('rename');
        const hint = [...(row?.querySelectorAll('span') ?? [])].find((s) => s.textContent === 'F2');
        expect(tokens(hint)).toEqual(split(menuItemHintClass));
        expect(row?.getAttribute('aria-describedby')).toBe(hint?.id);
        expect(hint?.id).not.toBe('');
    });

    // Neither row has a testid, so both are keyed by position, index 0 of their own list.
    // Reddened by sharing one id prefix down the tree: the hint at index 0 of the sub-menu then
    // takes the id of the hint at index 0 of the top list.
    it('gives a hint in a sub-menu an id of its own, and each row points at its own', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Top', handler: () => {}, hint: 'top hint' },
            {
                kind: 'sub',
                label: 'More',
                items: [
                    {
                        kind: 'action',
                        label: 'Inner',
                        handler: () => {},
                        hint: 'inner hint',
                    },
                ],
            },
        ]);
        const trigger = body.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        trigger?.focus();
        await press(trigger, 'ArrowRight');
        const ids = [byText('Top'), byText('Inner')].map((row) =>
            row?.getAttribute('aria-describedby'),
        );
        expect(ids[0]).not.toBe(ids[1]);
        for (const [row, text] of [
            [byText('Top'), 'top hint'],
            [byText('Inner'), 'inner hint'],
        ] as const) {
            const id = row?.getAttribute('aria-describedby') ?? '';
            expect(body.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
            expect(document.getElementById(id)?.textContent?.trim()).toBe(text);
        }
    });

    // Reddened by applying `menuItemHintClass` unconditionally in `DropdownItems.vue`: the
    // disabled row's hint then carries `text-muted-foreground`, muted ink under the row's fade.
    it('drops the quiet ink from the hint of a disabled row and keeps it on an enabled one', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Archive', handler: () => {}, hint: 'locked', disabled: true },
            { kind: 'action', label: 'Rename', handler: () => {}, hint: 'F2' },
        ]);
        const hintOf = (label: string) =>
            [...(byText(label)?.querySelectorAll('span') ?? [])].find(
                (s) => s.textContent?.trim() !== label,
            );
        expect(tokens(hintOf('Archive'))).toEqual(['text-[11px]']);
        expect(hintOf('Archive')?.classList.contains('text-muted-foreground')).toBe(false);
        expect(hintOf('Rename')?.classList.contains('text-muted-foreground')).toBe(true);
    });

    // Reddened by building the hint id from the `testid`: a space in it makes
    // `aria-describedby` an id list naming two ids that exist nowhere, and the row stays
    // unlinked from its hint.
    it('links a hint to its row even when the testid holds a space', async () => {
        await mountDropdown([
            {
                kind: 'action',
                label: 'Delete',
                handler: () => {},
                hint: 'cannot be undone',
                testid: 'delete job',
            },
        ]);
        const ids = (at('delete job')?.getAttribute('aria-describedby') ?? '').split(/\s+/);
        expect(ids).toHaveLength(1);
        expect(document.getElementById(ids[0] ?? '')?.textContent?.trim()).toBe('cannot be undone');
    });

    it('leaves a row without a hint undescribed', async () => {
        await mountDropdown([{ kind: 'action', label: 'Rename', handler: () => {}, testid: 'r' }]);
        expect(at('r')?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('never invokes the handler of a disabled action', async () => {
        const handler = vi.fn();
        await mountDropdown([
            { kind: 'action', label: 'Delete', handler, disabled: true, testid: 'del' },
        ]);
        expect(at('del')?.hasAttribute('data-disabled')).toBe(true);
        at('del')?.click();
        await press(at('del'), 'Enter');
        expect(handler).not.toHaveBeenCalled();
    });

    it('draws a danger action in the destructive ink and no other', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Delete', handler: () => {}, danger: true, testid: 'del' },
            { kind: 'action', label: 'Keep', handler: () => {}, testid: 'keep' },
        ]);
        expect(at('del')?.classList.contains('text-destructive')).toBe(true);
        expect(at('keep')?.classList.contains('text-destructive')).toBe(false);
    });

    // Reddened by dropping the `disabled` guard from the danger class: a disabled delete would
    // then be tinted, and read as a different kind of unavailable from any other disabled row.
    it('leaves a disabled danger action in the shared disabled form, with no ink of its own', async () => {
        await mountDropdown([
            {
                kind: 'action',
                label: 'Delete',
                handler: () => {},
                danger: true,
                disabled: true,
                testid: 'del',
            },
        ]);
        expect(at('del')?.classList.contains('text-destructive')).toBe(false);
        expect(at('del')?.classList.contains('data-disabled:opacity-50')).toBe(true);
    });

    // Reddened by keying a row on its label or its index: two "Delete" rows warn about a
    // duplicate key, and removing the first hands its node to the second.
    it('tells two rows with the same label apart by their testid', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const first: DropdownItem = {
            kind: 'action',
            label: 'Delete',
            handler: () => {},
            danger: true,
            testid: 'delete-a',
        };
        const second: DropdownItem = {
            kind: 'action',
            label: 'Delete',
            handler: () => {},
            testid: 'delete-b',
        };
        const wrapper = await mountDropdown([first, second]);
        expect(body.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
        const survivor = at('delete-b');

        await wrapper.setProps({ items: [second] });
        await flushPromises();
        expect(at('delete-b')).toBe(survivor);
        expect(at('delete-b')?.classList.contains('text-destructive')).toBe(false);
        expect(at('delete-a')).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });
});

describe('Dropdown: the open state', () => {
    it('is drawn when controlled open and absent when controlled closed', async () => {
        const wrapper = await mountDropdown([{ kind: 'separator' }], { open: false });
        expect(panel()).toBeNull();
        await wrapper.setProps({ open: true });
        await flushPromises();
        expect(panel()).not.toBeNull();
        await wrapper.setProps({ open: false });
        await flushPromises();
        expect(panel()).toBeNull();
    });

    it('asks to close, and stays open until the parent agrees, when controlled', async () => {
        const wrapper = await mountDropdown([{ kind: 'separator' }]);
        await press(panel(), 'Escape');
        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
        expect(panel()).not.toBeNull();
    });

    it('holds its own open state when none is given, and says so', async () => {
        const wrapper = mount(Dropdown, {
            attachTo: document.body,
            props: { items: [{ kind: 'separator' }], label: 'Actions' },
        });
        mounted.push(wrapper);
        await flushPromises();
        expect(panel()).toBeNull();

        const trigger = body.querySelector<HTMLElement>('[data-slot="button"]');
        trigger?.focus();
        await press(trigger, 'Enter');
        expect(panel()).not.toBeNull();
        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([true]);

        await press(panel(), 'Escape');
        await flushPromises();
        expect(panel()).toBeNull();
        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    });

    it('forwards side and align to the panel, and panelClass replaces its width floor', async () => {
        await mountDropdown([{ kind: 'separator' }], {
            side: 'top',
            align: 'start',
            panelClass: 'min-w-24',
        });
        expect(panel()?.getAttribute('data-side')).toBe('top');
        expect(panel()?.getAttribute('data-align')).toBe('start');
        expect(panel()?.classList.contains('min-w-24')).toBe(true);
        expect(panel()?.classList.contains('min-w-64')).toBe(false);
    });
});

describe('Dropdown: ticking rows', () => {
    // Every other case mounts `open: true`, which hides a close; these open the panel by the
    // trigger so the component owns the state, as a consumer's first dropdown does.
    async function mountUncontrolled(items: DropdownItem[]) {
        const wrapper = mount(Dropdown, {
            attachTo: document.body,
            props: { items, label: 'View' },
        });
        mounted.push(wrapper);
        await flushPromises();
        const trigger = body.querySelector<HTMLElement>('[data-slot="button"]');
        trigger?.focus();
        await press(trigger, 'Enter');
        expect(panel()).not.toBeNull();
        return wrapper;
    }

    // Reddened by dropping the `preventDefault` in the check row's `@select`: the first tick
    // then closes the panel, and the second one has nothing to click.
    it('keeps the panel open across two ticks, and closes it on a radio choice', async () => {
        const onChange = vi.fn();
        const onSelect = vi.fn();
        await mountUncontrolled([
            { kind: 'check', label: 'Parts', checked: false, onChange, testid: 'parts' },
            { kind: 'check', label: 'Labour', checked: false, onChange, testid: 'labour' },
            {
                kind: 'radio',
                value: 'a',
                onSelect,
                options: [
                    { value: 'a', label: 'Alpha' },
                    { value: 'b', label: 'Beta' },
                ],
            },
        ]);
        at('parts')?.click();
        await flushPromises();
        expect(panel()).not.toBeNull();
        at('labour')?.click();
        await flushPromises();
        expect(panel()).not.toBeNull();
        expect(onChange.mock.calls).toEqual([[true], [true]]);

        byText('Beta')?.click();
        await flushPromises();
        expect(onSelect.mock.calls).toEqual([['b']]);
        expect(panel()).toBeNull();
    });

    // Reddened by ignoring `closeOnSelect`: the row would then stay open when asked to close.
    it('closes the panel after a tick when the row asks for it', async () => {
        await mountUncontrolled([
            {
                kind: 'check',
                label: 'Parts',
                checked: false,
                onChange: () => {},
                closeOnSelect: true,
                testid: 'parts',
            },
        ]);
        at('parts')?.click();
        await flushPromises();
        expect(panel()).toBeNull();
    });
});

describe('Dropdown: the trigger', () => {
    it('is a plain button named by the label when no slot is given', async () => {
        const wrapper = await mountDropdown([{ kind: 'separator' }], {
            open: false,
            label: 'More',
        });
        const trigger = wrapper.get('[data-slot="button"]');
        expect(trigger.text()).toBe('More');
        expect(trigger.attributes('type')).toBe('button');
        expect(trigger.attributes('aria-haspopup')).toBe('menu');
    });

    it('draws the slot as the trigger content, handing it the open state', async () => {
        const wrapper = await mountDropdown(
            [{ kind: 'separator' }],
            { open: true, label: 'Row actions' },
            { trigger: (scope: { open: boolean }) => `dots ${scope.open}` },
        );
        const trigger = wrapper.get('[data-slot="button"]');
        expect(trigger.text()).toBe('dots true');
        expect(trigger.attributes('aria-label')).toBe('Row actions');
    });

    // Reddened by leaving `inheritAttrs` on (the fragment root drops the attribute, with a
    // warning) or by sending `$attrs` to the panel.
    it('puts a consumer attribute and class on the trigger, and panelClass on the panel', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mount(Dropdown, {
            attachTo: document.body,
            props: {
                items: [{ kind: 'separator' }],
                open: true,
                label: 'Actions',
                panelClass: 'min-w-24',
            },
            attrs: { 'data-testid': 'dd', class: 'from-consumer', title: 'Open actions' },
        });
        mounted.push(wrapper);
        await flushPromises();
        const trigger = at('dd');
        expect(trigger?.getAttribute('data-slot')).toBe('button');
        expect(trigger?.classList.contains('from-consumer')).toBe(true);
        expect(trigger?.getAttribute('title')).toBe('Open actions');
        expect(trigger?.getAttribute('type')).toBe('button');
        expect(panel()?.classList.contains('min-w-24')).toBe(true);
        expect(panel()?.classList.contains('from-consumer')).toBe(false);
        expect(panel()?.hasAttribute('data-testid')).toBe(false);
        expect(warn).not.toHaveBeenCalled();
    });
});

describe("Dropdown: a consumer's handler on the trigger", () => {
    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));

    async function mountWith(attrs: Record<string, unknown>) {
        const opened: boolean[] = [];
        const wrapper = mount(Dropdown, {
            attachTo: document.body,
            props: {
                items: [{ kind: 'separator' }],
                label: 'Actions',
                'onUpdate:open': (value: boolean) => opened.push(value),
            },
            attrs,
        });
        mounted.push(wrapper);
        await flushPromises();
        await wait();
        return { trigger: wrapper.get('button').element, opened };
    }

    it.each([
        ['click', () => new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })],
        [
            'keydown',
            () => new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        ],
    ])(
        'runs before the menu opens on %s, and its preventDefault keeps it shut',
        async (name, make) => {
            const key = `on${name[0]!.toUpperCase()}${name.slice(1)}`;
            const seen: boolean[] = [];
            const plain = await mountWith({ [key]: () => seen.push(panel() === null) });
            plain.trigger.dispatchEvent(make());
            await flushPromises();
            expect(seen).toEqual([true]);
            expect(plain.opened).toEqual([true]);
            expect(panel()).not.toBeNull();
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            document.body.innerHTML = '';

            const vetoed = await mountWith({ [key]: (event: Event) => event.preventDefault() });
            vetoed.trigger.dispatchEvent(make());
            await flushPromises();
            expect(vetoed.opened).toEqual([]);
            expect(panel()).toBeNull();
        },
    );

    it('lets the consumer win every attribute on the trigger but type, as before', async () => {
        const names = [
            'id',
            'role',
            'aria-haspopup',
            'aria-expanded',
            'aria-controls',
            'data-state',
            'data-disabled',
            'aria-disabled',
            'data-slot',
            'aria-label',
            'tabindex',
        ];
        const { trigger } = await mountWith({
            ...Object.fromEntries(names.map((name) => [name, `mine-${name}`])),
            type: 'submit',
        });
        for (const name of names) expect(trigger.getAttribute(name)).toBe(`mine-${name}`);
        expect(trigger.getAttribute('type')).toBe('button');
    });
});

describe('DropdownItems', () => {
    it('is the recursion the dropdown uses, and draws a nested list on its own root', async () => {
        const wrapper = mount(Dropdown, {
            attachTo: document.body,
            props: {
                open: true,
                items: [
                    {
                        kind: 'heading',
                        label: 'Outer',
                        items: [
                            {
                                kind: 'sub',
                                label: 'Inner',
                                items: [{ kind: 'separator' }],
                            },
                        ],
                    },
                ],
            },
        });
        mounted.push(wrapper);
        await flushPromises();
        // The top list and the heading's list: one instance each (the sub-menu's panel is not
        // mounted until it is opened). A render that flattened the recursion leaves one.
        expect(wrapper.findAllComponents(DropdownItems)).toHaveLength(2);
        expect(body.querySelector('[role="group"] [data-slot="menu-sub-trigger"]')).not.toBeNull();
    });
});

describe('Dropdown: a link row', () => {
    const push = vi.fn();
    // vue-router's RouterLink, as far as a press goes: it routes a plain primary press and
    // cancels it, and leaves a modified one to the browser.
    const RouterLink = defineComponent({
        props: { to: { type: String, required: true } },
        setup(props, { slots }) {
            return () =>
                h(
                    'a',
                    {
                        href: props.to,
                        onClick: (event: MouseEvent) => {
                            if (
                                event.defaultPrevented ||
                                event.button !== 0 ||
                                event.metaKey ||
                                event.ctrlKey ||
                                event.shiftKey ||
                                event.altKey
                            ) {
                                return;
                            }
                            event.preventDefault();
                            push(props.to);
                        },
                    },
                    slots.default?.(),
                );
        },
    });

    const linkItems: DropdownItem[] = [
        { kind: 'action', label: 'Assign mechanic', handler: () => {}, testid: 'assign' },
        { kind: 'link', label: 'Open job card', href: '/jobs/1042', testid: 'open' },
        {
            kind: 'link',
            label: 'Download invoice',
            href: '/invoices/1042.pdf',
            download: 'invoice-1042.pdf',
            testid: 'invoice',
        },
        {
            kind: 'link',
            label: 'Parts supplier',
            href: 'https://parts.example/1042',
            target: '_blank',
            hint: 'New tab',
            testid: 'supplier',
        },
        {
            kind: 'link',
            label: 'Archive',
            href: '/jobs/1042/archive',
            disabled: true,
            testid: 'archive',
        },
        { kind: 'link', label: 'Script', href: 'javascript:alert(1)', testid: 'script' },
        {
            kind: 'link',
            label: 'Scrap the frame',
            href: '/jobs/1042/scrap',
            danger: true,
            testid: 'scrap',
        },
    ];

    async function mountLinks(withRouter = true, door?: LinkDoor) {
        push.mockClear();
        const wrapper = mount(Dropdown, {
            attachTo: document.body,
            props: { items: linkItems, label: 'Job' },
            global: {
                ...(withRouter ? { components: { RouterLink } } : {}),
                plugins: door ? [createLinkDoor(door)] : [],
            },
        });
        mounted.push(wrapper);
        await flushPromises();
        const trigger = wrapper.get('button').element;
        trigger.dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
        );
        trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await flushPromises();
        return wrapper;
    }

    const click = (testid: string, init: MouseEventInit = {}): MouseEvent => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
        at(testid)?.dispatchEvent(event);
        return event;
    };

    // Fails if: a link row ignores the application's link door, or hands it an outside address.
    it('routes an in-app row through the link door, and only that row', async () => {
        const navigate = vi.fn();
        await mountLinks(true, { navigate, href: (to) => `/bench${String(to)}` });
        expect(at('open')?.getAttribute('href')).toBe('/bench/jobs/1042');
        expect(at('supplier')?.getAttribute('href')).toBe('https://parts.example/1042');
        expect(at('invoice')?.getAttribute('href')).toBe('/invoices/1042.pdf');
        const event = click('open');
        expect(navigate).toHaveBeenCalledWith('/jobs/1042', event);
        expect(event.defaultPrevented).toBe(true);
        expect(push).not.toHaveBeenCalled();
    });

    // Fails if: a door's link component is not drawn for a link row, or is handed `to`.
    it('draws an in-app row with the door’s component, in its prop', async () => {
        const BenchLink = defineComponent({
            props: { href: { type: String, required: true } },
            setup(props, { slots }) {
                return () => h('a', { href: `/bench${props.href}` }, slots.default?.());
            },
        });
        await mountLinks(true, { component: BenchLink, prop: 'href' });
        expect(at('open')?.getAttribute('href')).toBe('/bench/jobs/1042');
        expect(at('open')?.getAttribute('role')).toBe('menuitem');
        expect(at('supplier')?.getAttribute('href')).toBe('https://parts.example/1042');
    });

    // Fails if: a link row hands a door with `props` its target in one prop, or the mapped props
    // override the row's menu role or slot.
    it('draws an in-app row with the props a door’s props gives, still a menu row', async () => {
        const SpreadLink = defineComponent({
            props: { to: { type: String, required: true }, from: { type: String, default: '' } },
            setup(props, { slots }) {
                return () => h('a', { href: props.to, 'data-from': props.from }, slots.default?.());
            },
        });
        await mountLinks(true, {
            component: SpreadLink,
            props: (to) => ({ to, from: 'menu', role: 'link', 'data-slot': 'route' }),
        });
        expect(at('open')?.getAttribute('href')).toBe('/jobs/1042');
        expect(at('open')?.getAttribute('data-from')).toBe('menu');
        expect(at('open')?.getAttribute('role')).toBe('menuitem');
        expect(at('open')?.getAttribute('data-slot')).toBe('menu-item');
        expect(at('supplier')?.hasAttribute('data-from')).toBe(false);
    });

    // Fails if: a link row stops being a real anchor that is still a menu row.
    it('draws a link row as an anchor menu row', async () => {
        await mountLinks();
        const open = at('open');
        expect(open?.tagName).toBe('A');
        expect(open?.getAttribute('role')).toBe('menuitem');
        expect(open?.getAttribute('href')).toBe('/jobs/1042');
        expect(open?.getAttribute('data-slot')).toBe('menu-item');
    });

    // Fails if: a plain press on an in-app link is not routed once, or leaves the panel open.
    it('routes a plain press on an in-app link and closes the panel', async () => {
        await mountLinks();
        const event = click('open');
        await flushPromises();
        expect(push).toHaveBeenCalledTimes(1);
        expect(push).toHaveBeenCalledWith('/jobs/1042');
        expect(event.defaultPrevented).toBe(true);
        expect(panel()).toBeNull();
    });

    // Fails if: a modified press is taken from the browser.
    it('leaves a modified press to the browser', async () => {
        await mountLinks();
        const event = click('open', { ctrlKey: true });
        await flushPromises();
        expect(push).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Fails if: a download or a new-tab link is handed to the router, or loses its attributes.
    it('draws a download and a new-tab link as plain anchors', async () => {
        await mountLinks();
        expect(at('invoice')?.getAttribute('download')).toBe('invoice-1042.pdf');
        expect(at('invoice')?.getAttribute('href')).toBe('/invoices/1042.pdf');
        expect(at('supplier')?.getAttribute('target')).toBe('_blank');
        expect(at('supplier')?.getAttribute('rel')).toBe('noopener');
        click('invoice');
        click('supplier');
        expect(push).not.toHaveBeenCalled();
    });

    // Fails if: a disabled row, or one whose address can run script, keeps an href.
    it('draws a disabled link and a refused address without an href', async () => {
        await mountLinks();
        for (const testid of ['archive', 'script']) {
            expect(at(testid)?.hasAttribute('href'), testid).toBe(false);
            expect(at(testid)?.getAttribute('aria-disabled'), testid).toBe('true');
        }
    });

    // Fails if: a link row loses the hint or the danger ink an action row draws.
    it('gives a link row the hint and the danger ink of an action row', async () => {
        await mountLinks();
        const supplier = at('supplier');
        const hint = document.getElementById(supplier?.getAttribute('aria-describedby') ?? '');
        expect(hint?.textContent?.trim()).toBe('New tab');
        expect(tokens(hint)).toEqual(split(menuItemHintClass));
        expect(at('scrap')?.classList).toContain('text-destructive');
        expect(at('open')?.classList).not.toContain('text-destructive');
    });

    // Fails if: without a router an in-app link stops being a plain anchor.
    it('draws a plain anchor for an in-app link where no router is registered', async () => {
        await mountLinks(false);
        expect(at('open')?.getAttribute('href')).toBe('/jobs/1042');
        expect(at('open')?.tagName).toBe('A');
    });
});

describe('Dropdown types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof Dropdown>['$props']>[] = [
            // @ts-expect-error — the trigger is given `type: 'button'` after a consumer's attributes
            { type: 'submit' },
        ];
        expect(written).toHaveLength(1);
    });
});

describe('Dropdown link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof Dropdown>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
