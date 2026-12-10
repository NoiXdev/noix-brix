import { toast } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../test/dom';
import { AppearancePicker } from '../components/appearance-picker/AppearancePicker';
import { BlockingScreen } from '../components/blocking-screen/BlockingScreen';
import { DateField } from '../components/date-picker/DateField';
import { Dialog } from '../components/dialog/Dialog';
import { DialogSurface } from '../components/dialog/DialogSurface';
import { Dropdown } from '../components/dropdown/Dropdown';
import { MenuContent } from '../components/menu/MenuContent';
import { MenuItem } from '../components/menu/MenuItem';
import { MenuRoot } from '../components/menu/MenuRoot';
import { MenuSub } from '../components/menu/MenuSub';
import { MenuSubContent } from '../components/menu/MenuSubContent';
import { MenuSubTrigger } from '../components/menu/MenuSubTrigger';
import { MenuTrigger } from '../components/menu/MenuTrigger';
import { NavGroup } from '../components/nav/NavGroup';
import { NavItem } from '../components/nav/NavItem';
import { NAV_FLYOUT_OPEN_DELAY } from '../components/nav/navChain';
import { NAV_COLLAPSED } from '../components/nav/navRegistry';
import { PopoverPanel } from '../components/popover-panel/PopoverPanel';
import { RichEditorMentionList } from '../components/rich-editor/RichEditorMentionList';
import type { MentionBridge } from '../components/rich-editor/presets';
import { RowActions } from '../components/row-actions/RowActions';
import { Select } from '../components/select/Select';
import { SelectContent } from '../components/select/SelectContent';
import { SelectItem } from '../components/select/SelectItem';
import { SelectTrigger } from '../components/select/SelectTrigger';
import { SelectValue } from '../components/select/SelectValue';
import { ToastHost } from '../components/toast/ToastHost';
import { Tooltip } from '../components/tooltip/Tooltip';

installDomShims();

// Where every overlay landed with no portal target, recorded before the target existed: each one
// is a child of `document.body`, outside the element its tree was rendered in. The portal target
// must leave this exactly as it is while nothing names one.

beforeEach(() => {
    // The appearance picker asks for `matchMedia`, which jsdom lacks.
    vi.stubGlobal('matchMedia', () => ({
        matches: false,
        media: '',
        addEventListener: () => {},
        removeEventListener: () => {},
    }));
});

afterEach(() => {
    act(() => toast.clear());
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

const views: RenderResult[] = [];
function draw(element: ReactElement): RenderResult {
    const view = render(element);
    views.push(view);
    return view;
}

const settle = () =>
    act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });

const find = (selector: string): HTMLElement => {
    const found = document.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
};

/** A one-option fake of the editor's mention bridge, open. */
const OPEN = {
    open: true,
    items: [{ id: 'r1', label: 'Rosa Brake' }],
    active: 0,
    busy: false,
};
const bridge: MentionBridge = {
    listId: 'pin-mentions',
    state: () => OPEN,
    subscribe: () => () => {},
    highlight: () => {},
    choose: () => {},
    setListElement: () => {},
    dismiss: () => {},
};

/** Each overlay site, drawn open; resolves to the selector of the overlay's own element. */
const SITES: Record<string, () => Promise<string>> = {
    async DialogSurface() {
        draw(<DialogSurface open label="Brake service" />);
        await settle();
        return '[role="dialog"]';
    },
    async 'DialogSurface scrim'() {
        draw(<DialogSurface open label="Brake service" />);
        await settle();
        return '[data-testid="dialog-overlay"]';
    },
    async Dialog() {
        draw(<Dialog open title="Brake service" />);
        await settle();
        return '[role="dialog"]';
    },
    async PopoverPanel() {
        draw(
            <PopoverPanel
                open
                trigger={<button type="button">Parts</button>}
                panel="Chain, cassette"
            />,
        );
        await settle();
        return '[data-slot="popover-panel"]';
    },
    async MenuContent() {
        draw(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>Job</MenuTrigger>
                <MenuContent>
                    <MenuItem>Close job</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        return '[data-slot="menu-content"]';
    },
    async MenuSubContent() {
        draw(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>Job</MenuTrigger>
                <MenuContent>
                    <MenuSub>
                        <MenuSubTrigger data-testid="sub-trigger">Move to</MenuSubTrigger>
                        <MenuSubContent>
                            <MenuItem>Bench 2</MenuItem>
                        </MenuSubContent>
                    </MenuSub>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        // The library shuts a sub-menu that starts open inside a menu that is opening.
        const sub = find('[data-testid="sub-trigger"]');
        sub.focus();
        fireEvent.keyDown(sub, { key: 'ArrowRight' });
        await settle();
        return '[data-slot="menu-sub-content"]';
    },
    async SelectContent() {
        draw(
            <Select defaultOpen>
                <SelectTrigger>
                    <SelectValue placeholder="Bench" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="one">Bench 1</SelectItem>
                </SelectContent>
            </Select>,
        );
        await settle();
        return '[data-slot="select-content"]';
    },
    async Tooltip() {
        draw(<Tooltip open trigger={<button type="button">Del</button>} content="Delete job" />);
        await settle();
        return '[data-slot="tooltip"]';
    },
    async ToastHost() {
        draw(<ToastHost />);
        act(() => {
            toast.success('Job saved');
        });
        await settle();
        return '[data-testid="toast-host"]';
    },
    async 'DateField popover'() {
        draw(
            <DateField slotName="date-picker" text="" placeholder="DD.MM.YYYY" open narrow={false}>
                <div data-testid="calendar">calendar</div>
            </DateField>,
        );
        await settle();
        return '[data-testid="calendar"]';
    },
    async 'DateField sheet'() {
        draw(
            <DateField slotName="date-picker" text="" placeholder="DD.MM.YYYY" open narrow>
                <div data-testid="calendar">calendar</div>
            </DateField>,
        );
        await settle();
        return '[data-testid="date-field-sheet"]';
    },
    async NavFlyout() {
        vi.useFakeTimers();
        const view = draw(
            <NAV_COLLAPSED value>
                <NavGroup label="Catalog">
                    <NavItem to="/wheels">Wheels</NavItem>
                </NavGroup>
            </NAV_COLLAPSED>,
        );
        fireEvent.pointerEnter(
            view.container.querySelector<HTMLElement>('[data-slot="nav-group-trigger"]')!,
        );
        await act(() => vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY));
        await act(() => vi.advanceTimersByTimeAsync(0));
        return '[data-slot="nav-flyout"]';
    },
    async 'BlockingScreen overlay'() {
        draw(<BlockingScreen title="Back shortly" mode="overlay" />);
        await settle();
        return '[data-slot="blocking-screen"]';
    },
    async 'RichEditor mention list'() {
        draw(<RichEditorMentionList bridge={bridge} announce={() => {}} />);
        await settle();
        return '[data-slot="rich-editor-mention-list"]';
    },
    async Dropdown() {
        draw(
            <Dropdown
                open
                label="Job"
                items={[{ kind: 'action', label: 'Close job', handler: () => {} }]}
            />,
        );
        await settle();
        return '[data-slot="menu-content"]';
    },
    async 'RowActions kebab'() {
        draw(
            <RowActions actions={[{ label: 'Close job', handler: () => {} }]}>
                Courier bike
            </RowActions>,
        );
        fireEvent.pointerDown(find('[data-testid="kebab"]'), {
            button: 0,
            ctrlKey: false,
            pointerType: 'mouse',
        });
        await settle();
        return '[role="menu"]';
    },
    async 'RowActions cursor'() {
        draw(
            <RowActions actions={[{ label: 'Close job', handler: () => {} }]}>
                Courier bike
            </RowActions>,
        );
        fireEvent.contextMenu(find('[data-slot="row-actions"]'), { clientX: 40, clientY: 30 });
        await settle();
        return '[role="menu"]';
    },
    async 'RowActions cursor anchor'() {
        draw(
            <RowActions actions={[{ label: 'Close job', handler: () => {} }]}>
                Courier bike
            </RowActions>,
        );
        fireEvent.contextMenu(find('[data-slot="row-actions"]'), { clientX: 40, clientY: 30 });
        await settle();
        return 'span[aria-hidden="true"][aria-label]';
    },
    async 'AppearancePicker portal'() {
        draw(
            <AppearancePicker
                themes={['graphite', 'kingfisher']}
                storagePrefix="k"
                layout="popover"
                portal
            />,
        );
        fireEvent.click(find('[data-testid="appearance-trigger"]'));
        await settle();
        return '[data-slot="popover-panel"]';
    },
};

/** Where `element` sits: under `body` directly (outside every rendered root), or in place. */
function where(element: HTMLElement): string {
    const roots = views.map((view) => view.container);
    let node: HTMLElement | null = element;
    while (node !== null && node.parentElement !== document.body) node = node.parentElement;
    if (node === null) return 'detached';
    return roots.includes(node) ? 'in place' : 'body';
}

describe('where every overlay lands with no portal target', () => {
    afterEach(() => {
        views.length = 0;
    });
    for (const [site, open] of Object.entries(SITES)) {
        it(site, async () => {
            const selector = await open();
            expect(where(find(selector))).toBe('body');
        });
    }
});
