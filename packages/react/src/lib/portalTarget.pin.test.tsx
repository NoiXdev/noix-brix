import { toast, type PortalTarget } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../test/dom';
import { PortalTargetProvider } from '../portalTarget';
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
    setup = {};
    views.length = 0;
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

/** What a matrix case adds to every site it draws: a provided target, a shell's prop. */
interface Setup {
    /** The provided target; absent, no provider is rendered at all. */
    provided?: { target: PortalTarget | undefined };
    /** The shell's own `portalTarget`; absent, the prop is not passed at all. */
    prop?: { portalTarget: PortalTarget | undefined };
}
let setup: Setup = {};
/** The shell's own prop for the case being drawn, spread into the shell's props. */
const shell = (): { portalTarget?: PortalTarget } => setup.prop ?? {};

const views: RenderResult[] = [];
function draw(element: ReactElement): RenderResult {
    const view = render(
        setup.provided ? (
            <PortalTargetProvider target={setup.provided.target}>{element}</PortalTargetProvider>
        ) : (
            element
        ),
    );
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
        draw(<DialogSurface open label="Brake service" {...shell()} />);
        await settle();
        return '[role="dialog"]';
    },
    async 'DialogSurface scrim'() {
        draw(<DialogSurface open label="Brake service" {...shell()} />);
        await settle();
        return '[data-testid="dialog-overlay"]';
    },
    async Dialog() {
        draw(<Dialog open title="Brake service" {...shell()} />);
        await settle();
        return '[role="dialog"]';
    },
    async PopoverPanel() {
        draw(
            <PopoverPanel
                open
                {...shell()}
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
                <MenuContent {...shell()}>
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
                        <MenuSubContent {...shell()}>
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
                <SelectContent {...shell()}>
                    <SelectItem value="one">Bench 1</SelectItem>
                </SelectContent>
            </Select>,
        );
        await settle();
        return '[data-slot="select-content"]';
    },
    async Tooltip() {
        draw(
            <Tooltip
                open
                trigger={<button type="button">Del</button>}
                content="Delete job"
                {...shell()}
            />,
        );
        await settle();
        return '[data-slot="tooltip"]';
    },
    async ToastHost() {
        draw(<ToastHost {...shell()} />);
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

// The portal target, site by site: a provided target is honoured, `null` draws the overlay where
// it is declared, and a shell's own prop wins over the provided value in both directions.

/** The shells a consumer places, which take a `portalTarget` prop of their own. */
const SHELLS = new Set([
    'DialogSurface',
    'DialogSurface scrim',
    'Dialog',
    'PopoverPanel',
    'MenuContent',
    'MenuSubContent',
    'SelectContent',
    'Tooltip',
    'ToastHost',
]);

/** Where `element` sits once targets exist: in `#frame`, in `#bench`, in place, or `body`. */
function placed(element: HTMLElement): string {
    for (const id of ['frame', 'bench']) {
        if (document.getElementById(id)?.contains(element)) return id;
    }
    return where(element);
}

/** Two containers an overlay can be aimed at, beside the rendered roots. */
function targets(): { frame: HTMLElement; bench: HTMLElement } {
    const frame = document.createElement('div');
    frame.id = 'frame';
    const bench = document.createElement('div');
    bench.id = 'bench';
    document.body.append(frame, bench);
    return { frame, bench };
}

describe('the portal target, site by site', () => {
    for (const [site, open] of Object.entries(SITES)) {
        describe(site, () => {
            it('goes into a provided selector', async () => {
                targets();
                setup = { provided: { target: '#frame' } };
                expect(placed(find(await open()))).toBe('frame');
            });

            it('goes into a provided element', async () => {
                const { frame } = targets();
                setup = { provided: { target: frame } };
                expect(placed(find(await open()))).toBe('frame');
            });

            it('is drawn in place for a provided null', async () => {
                targets();
                setup = { provided: { target: null } };
                const element = find(await open());
                // The navigation chain is never drawn in place: its keys belong to one link.
                expect(placed(element)).toBe(site === 'NavFlyout' ? 'body' : 'in place');
                if (site === 'MenuSubContent') {
                    // In place beside the menu's panel, not inside it.
                    expect(find('[data-slot="menu-content"]').contains(element)).toBe(false);
                }
            });

            it('stays on the body for a provider given undefined', async () => {
                targets();
                setup = { provided: { target: undefined } };
                expect(placed(find(await open()))).toBe('body');
            });

            if (!SHELLS.has(site)) return;

            it('takes its own selector over the provided one', async () => {
                targets();
                setup = { provided: { target: '#frame' }, prop: { portalTarget: '#bench' } };
                expect(placed(find(await open()))).toBe('bench');
            });

            it('is drawn in place for its own null under a provided target', async () => {
                targets();
                setup = { provided: { target: '#frame' }, prop: { portalTarget: null } };
                const element = find(await open());
                if (site === 'MenuSubContent') {
                    // Never inside the panel that holds its trigger: beside the menu's panel,
                    // which went into the provided target.
                    expect(placed(element)).toBe('frame');
                    expect(find('[data-slot="menu-content"]').contains(element)).toBe(false);
                } else {
                    expect(placed(element)).toBe('in place');
                }
            });

            it('takes its own target over a provided null', async () => {
                targets();
                setup = { provided: { target: null }, prop: { portalTarget: '#bench' } };
                expect(placed(find(await open()))).toBe('bench');
            });

            it('takes its own element with nothing provided', async () => {
                const { bench } = targets();
                setup = { prop: { portalTarget: bench } };
                expect(placed(find(await open()))).toBe('bench');
            });

            it('reads an undefined prop as unset, not as null', async () => {
                targets();
                setup = { provided: { target: '#frame' }, prop: { portalTarget: undefined } };
                expect(placed(find(await open()))).toBe('frame');
            });
        });
    }
});
