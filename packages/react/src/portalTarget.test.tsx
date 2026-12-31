import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type Context, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from './test/dom';
import {
    Dialog,
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    PopoverPanel,
    PortalTargetProvider,
    usePortalTarget,
    type PortalTarget,
} from './index';

installDomShims();

// The portal target's delivery (the provider, a subtree's own, a selector that matches nothing)
// and what an overlay drawn in place still does: its focus trap, Escape, a press outside, the
// focus going back, the scroll lock, and the portal boundary it no longer needs. Which site
// honours what is `lib/portalTarget.pin.test.tsx`.

beforeEach(() => {
    document.body.innerHTML = '<div id="frame"></div><div id="bench"></div>';
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const at = (selector: string) => document.querySelector<HTMLElement>(selector);
const frame = () => at('#frame')!;

/** Lets the engine's focus moves and dismissals run. */
const settle = () =>
    act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
    });

/** A primary press outside: Radix dismisses on the click that completes it (see Dialog.test). */
function outsidePress(target: Element): void {
    fireEvent.pointerDown(target, { button: 0, pointerType: 'mouse' });
    fireEvent.click(target, { button: 0 });
}

/** A dialog the app opens from a button, with two buttons inside. */
function DialogHost({ target, onKey }: { target?: PortalTarget; onKey?: () => void }) {
    const [open, setOpen] = useState(false);
    return (
        <div id="host" onKeyDown={onKey}>
            <button id="opener" type="button" onClick={() => setOpen(true)}>
                Open job
            </button>
            <Dialog
                open={open}
                onOpenChange={setOpen}
                title="Brake service"
                {...(target === undefined ? {} : { portalTarget: target })}
            >
                <button id="first" type="button">
                    Pads
                </button>
                <button id="last" type="button">
                    Rotor
                </button>
            </Dialog>
            <button id="outside" type="button">
                Elsewhere
            </button>
        </div>
    );
}

async function openDialog(): Promise<void> {
    const opener = at('#opener')!;
    opener.focus();
    fireEvent.click(opener);
    await settle();
}

describe('delivering the portal target', () => {
    it('sets the target for everything under the provider', async () => {
        render(
            <PortalTargetProvider target="#frame">
                <DialogHost />
            </PortalTargetProvider>,
        );
        await openDialog();
        expect(frame().contains(at('[role="dialog"]'))).toBe(true);
    });

    it('lets a provider further down name a subtree’s own target', async () => {
        render(
            <PortalTargetProvider target="#frame">
                <PortalTargetProvider target={at('#bench')!}>
                    <DialogHost />
                </PortalTargetProvider>
            </PortalTargetProvider>,
        );
        await openDialog();
        expect(at('#bench')!.contains(at('[role="dialog"]'))).toBe(true);
    });

    it('draws nothing, with a warning, for a selector that matches nothing', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(
            <PortalTargetProvider target="#nowhere">
                <DialogHost />
            </PortalTargetProvider>,
        );
        await openDialog();
        expect(at('[role="dialog"]')).toBeNull();
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('#nowhere'));
    });

    it('reads a target provided by another copy of the package, under the registry key', async () => {
        const store = globalThis as unknown as Record<symbol, Context<PortalTarget | undefined>>;
        const shared = store[Symbol.for('noix.brix.portal-target.react')]!;
        expect(shared).toBeDefined();
        render(
            <shared.Provider value="#frame">
                <DialogHost />
            </shared.Provider>,
        );
        await openDialog();
        expect(frame().contains(at('[role="dialog"]'))).toBe(true);
    });
});

describe('a dialog drawn in place', () => {
    it('is drawn inside the component that declares it', async () => {
        render(<DialogHost target={null} />);
        await openDialog();
        expect(at('#host')!.contains(at('[role="dialog"]'))).toBe(true);
        expect(at('#host')!.contains(at('[data-testid="dialog-overlay"]'))).toBe(true);
    });

    it('takes the focus, keeps Tab inside, and locks the page’s scroll', async () => {
        render(<DialogHost target={null} />);
        await openDialog();
        const dialog = at('[role="dialog"]')!;
        expect(dialog.contains(document.activeElement)).toBe(true);
        const last = at('#last')!;
        last.focus();
        fireEvent.keyDown(last, { key: 'Tab' });
        expect(dialog.contains(document.activeElement)).toBe(true);
        // The engine's scroll lock styles the body, wherever the dialog is drawn.
        expect(document.body.getAttribute('data-scroll-locked')).not.toBeNull();
    });

    it('closes on Escape and gives the focus back to its opener', async () => {
        render(<DialogHost target={null} />);
        await openDialog();
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        await settle();
        expect(at('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(at('#opener'));
        expect(document.body.getAttribute('data-scroll-locked')).toBeNull();
    });

    it('closes on a press outside it', async () => {
        render(<DialogHost target={null} />);
        await openDialog();
        outsidePress(at('#outside')!);
        await settle();
        expect(at('[role="dialog"]')).toBeNull();
    });

    it('lets a handler above it hear its keys, since there is no portal to stand for', async () => {
        const inPlace = vi.fn();
        render(<DialogHost target={null} onKey={inPlace} />);
        await openDialog();
        fireEvent.keyDown(at('#first')!, { key: 'a' });
        expect(inPlace).toHaveBeenCalledTimes(1);
        cleanup();
        document.body.innerHTML = '<div id="frame"></div>';

        // Portalled into a target, the boundary still ends React's dispatch at the panel.
        const portalled = vi.fn();
        render(<DialogHost target="#frame" onKey={portalled} />);
        await openDialog();
        fireEvent.keyDown(at('#first')!, { key: 'a' });
        expect(portalled).not.toHaveBeenCalled();
    });
});

describe('a popover panel drawn in place', () => {
    function Host() {
        const [open, setOpen] = useState(false);
        return (
            <div id="host">
                <PopoverPanel
                    open={open}
                    onOpenChange={setOpen}
                    portalTarget={null}
                    trigger={
                        <button id="opener" type="button">
                            Parts
                        </button>
                    }
                    panel={
                        <button id="chain" type="button">
                            Chain
                        </button>
                    }
                />
                <button id="outside" type="button">
                    Elsewhere
                </button>
            </div>
        );
    }

    async function openPanel(): Promise<void> {
        render(<Host />);
        const opener = at('#opener')!;
        opener.focus();
        fireEvent.click(opener);
        await settle();
    }

    it('is drawn beside its trigger and closes on Escape, giving the focus back', async () => {
        await openPanel();
        const panel = at('[data-slot="popover-panel"]')!;
        expect(at('#host')!.contains(panel)).toBe(true);
        fireEvent.keyDown(document.activeElement ?? panel, { key: 'Escape' });
        await settle();
        expect(at('[data-slot="popover-panel"]')).toBeNull();
        expect(document.activeElement).toBe(at('#opener'));
    });

    it('closes on a press outside it', async () => {
        await openPanel();
        outsidePress(at('#outside')!);
        await settle();
        expect(at('[data-slot="popover-panel"]')).toBeNull();
    });
});

describe('a menu drawn in place', () => {
    function Cascade({ children }: { children?: ReactNode }) {
        return (
            <PortalTargetProvider target={null}>
                <div id="host">
                    <MenuRoot modal={false}>
                        <MenuTrigger id="opener">Job</MenuTrigger>
                        <MenuContent>
                            <MenuItem>Rename</MenuItem>
                            <MenuSub>
                                <MenuSubTrigger id="sub-trigger">Move to</MenuSubTrigger>
                                <MenuSubContent data-testid="sub-panel">
                                    <MenuItem>Bench one</MenuItem>
                                    <MenuSub>
                                        <MenuSubTrigger id="deep-trigger">
                                            Back of the shop
                                        </MenuSubTrigger>
                                        <MenuSubContent data-testid="deep-panel">
                                            <MenuItem>Rack</MenuItem>
                                        </MenuSubContent>
                                    </MenuSub>
                                </MenuSubContent>
                            </MenuSub>
                        </MenuContent>
                    </MenuRoot>
                    {children}
                </div>
            </PortalTargetProvider>
        );
    }

    async function openCascade(): Promise<void> {
        render(<Cascade />);
        const opener = at('#opener')!;
        opener.focus();
        fireEvent.keyDown(opener, { key: 'Enter' });
        await settle();
    }

    it('draws its sub-panels beside its panel, so ArrowLeft closes one level', async () => {
        await openCascade();
        at('#sub-trigger')!.focus();
        fireEvent.keyDown(at('#sub-trigger')!, { key: 'ArrowRight' });
        await settle();
        at('#deep-trigger')!.focus();
        fireEvent.keyDown(at('#deep-trigger')!, { key: 'ArrowRight' });
        await settle();
        const panel = at('[data-slot="menu-content"]')!;
        expect(at('#host')!.contains(panel)).toBe(true);
        expect(at('#host')!.contains(at('[data-testid="deep-panel"]'))).toBe(true);
        expect(panel.contains(at('[data-testid="sub-panel"]'))).toBe(false);
        expect(at('[data-testid="sub-panel"]')!.contains(at('[data-testid="deep-panel"]'))).toBe(
            false,
        );

        fireEvent.keyDown(at('[data-testid="deep-panel"]')!, { key: 'ArrowLeft' });
        await settle();
        expect(at('[data-testid="deep-panel"]')).toBeNull();
        expect(at('[data-testid="sub-panel"]')).not.toBeNull();
    });

    it('closes on Escape and gives the focus back to its trigger', async () => {
        await openCascade();
        expect(at('[data-slot="menu-content"]')).not.toBeNull();
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        await settle();
        expect(at('[data-slot="menu-content"]')).toBeNull();
        expect(document.activeElement).toBe(at('#opener'));
    });
});

describe('usePortalTarget', () => {
    const read = (wrap: (child: ReactNode) => ReactNode): PortalTarget | undefined => {
        const seen = vi.fn<(target: PortalTarget | undefined) => void>();
        function Reader() {
            seen(usePortalTarget());
            return null;
        }
        render(wrap(<Reader />));
        expect(seen).toHaveBeenCalled();
        return seen.mock.lastCall![0];
    };

    it('reads the nearest provider: a selector, an element or null', () => {
        expect(
            read((child) => <PortalTargetProvider target="#frame">{child}</PortalTargetProvider>),
        ).toBe('#frame');
        expect(
            read((child) => (
                <PortalTargetProvider target="#frame">
                    <PortalTargetProvider target={frame()}>{child}</PortalTargetProvider>
                </PortalTargetProvider>
            )),
        ).toBe(frame());
        expect(
            read((child) => (
                <PortalTargetProvider target="#frame">
                    <PortalTargetProvider target={null}>{child}</PortalTargetProvider>
                </PortalTargetProvider>
            )),
        ).toBeNull();
    });

    it('is undefined without a provider and under one that names no target', () => {
        expect(read((child) => child)).toBeUndefined();
        expect(
            read((child) => (
                <PortalTargetProvider target="#frame">
                    <PortalTargetProvider>{child}</PortalTargetProvider>
                </PortalTargetProvider>
            )),
        ).toBeUndefined();
    });
});
