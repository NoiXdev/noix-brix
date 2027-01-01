import { PANEL_STACK_LABELS, type PanelStackSession } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode, useState, type CSSProperties } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { PortalTargetProvider } from '../../portalTarget';
import { ConfirmDialog } from '../confirm-dialog';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from '../menu';
import { PanelStack, type PanelStackPanel } from './index';
import { PANEL_STACK_BAR_NAME } from './panelStackClasses';
import { StackPanel } from './StackPanel';

/** jsdom lays nothing out: the stack's own width, and the observers to tell about a new one. */
let width = 0;
const observers = new Set<() => void>();
class Observer {
    constructor(private readonly told: () => void) {}
    observe(): void {
        observers.add(this.told);
    }
    unobserve(): void {}
    disconnect(): void {
        observers.delete(this.told);
    }
}
function resize(to: number): void {
    width = to;
    act(() => observers.forEach((told) => told()));
}

const note = (name: string): PanelStackPanel => ({
    id: name.toLowerCase(),
    title: `Note to ${name}`,
});
const IDA = note('Ida');
const OTTO = note('Otto');
const LENE = note('Lene');
const NOTES = [IDA, OTTO, LENE];

let mounted: string[] = [];
function Note({ panel }: { panel: PanelStackPanel }) {
    useState(() => mounted.push(panel.id));
    return (
        <>
            <input aria-label={`Subject ${panel.id}`} />
            <textarea aria-label={`Text ${panel.id}`} />
        </>
    );
}

/** An application: a button per note, a stack, and what it reports. */
const heard = { minimised: vi.fn(), close: vi.fn() };
function App({ start = [], ask = false }: { start?: PanelStackPanel[]; ask?: boolean }) {
    const [panels, setPanels] = useState(start);
    const [asked, setAsked] = useState<string | null>(null);
    const drop = (id: string) => setPanels((now) => now.filter((panel) => panel.id !== id));
    return (
        <>
            {NOTES.map((panel) => (
                <button key={panel.id} onClick={() => setPanels((now) => [...now, panel])}>
                    Write {panel.id}
                </button>
            ))}
            <PanelStack
                panels={panels}
                renderPanel={(panel) => <Note panel={panel} />}
                onMinimisedChange={heard.minimised}
                onClose={(id) => {
                    heard.close(id);
                    if (ask) setAsked(id);
                    else drop(id);
                }}
            />
            <ConfirmDialog
                open={asked !== null}
                onOpenChange={(open) => {
                    if (!open) setAsked(null);
                }}
                title="Discard the note?"
                confirmLabel="Discard"
                onConfirm={() => {
                    drop(asked!);
                    setAsked(null);
                }}
            />
        </>
    );
}

const panel = (who: PanelStackPanel) => screen.getByRole('dialog', { name: who.title });
const shut = (who: PanelStackPanel) =>
    screen.queryByRole('button', { name: who.title, expanded: false });
const button = (name: string) => screen.getByRole('button', { name });
function press(name: string): void {
    const element = button(name);
    act(() => element.focus());
    fireEvent.click(element);
}
const field = (who: PanelStackPanel) =>
    document.querySelector<HTMLInputElement>(`[aria-label="Subject ${who.id}"]`)!;
const standing = () =>
    screen.queryAllByRole('dialog').map((element) => element.getAttribute('data-panel'));
const escape = (init: object = {}) =>
    fireEvent.keyDown(document.activeElement!, { key: 'Escape', ...init });

beforeEach(() => {
    width = 1400;
    mounted = [];
    vi.stubGlobal('ResizeObserver', Observer);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
    heard.minimised.mockClear();
    heard.close.mockClear();
});
afterEach(() => {
    cleanup();
    observers.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('PanelStack', () => {
    it('draws a region with a non-modal dialog per panel, named by its title', () => {
        render(<App start={[IDA, OTTO]} />);
        const region = screen.getByRole('region', { name: 'Open panels' });
        expect(region.parentElement).toBe(document.body);
        expect(within(region).getAllByRole('dialog')).toHaveLength(2);
        expect(panel(IDA).getAttribute('aria-modal')).toBeNull();
        expect(within(panel(IDA)).getByLabelText('Subject ida')).toBeTruthy();
        expect(document.activeElement).toBe(document.body);
    });

    it('is no landmark while it holds nothing', () => {
        render(<App />);
        expect(screen.queryByRole('region')).toBeNull();
    });

    it('focuses the first field of a panel that opens, and the opener once it closes', () => {
        render(<App />);
        press('Write ida');
        expect(document.activeElement).toBe(field(IDA));
        press('Close Note to Ida');
        expect(heard.close).toHaveBeenCalledWith('ida');
        expect(document.activeElement).toBe(button('Write ida'));
    });

    it('does nothing itself when the cross is pressed', () => {
        render(<PanelStack panels={[IDA]} renderPanel={() => null} onClose={heard.close} />);
        press('Close Note to Ida');
        expect(heard.close).toHaveBeenCalledTimes(1);
        expect(panel(IDA)).toBeTruthy();
    });

    it('minimises to a bar and back, and builds the content once', () => {
        render(<App />);
        press('Write ida');
        const text = document.querySelector<HTMLTextAreaElement>('[aria-label="Text ida"]')!;
        act(() => text.focus());
        fireEvent.change(text, { target: { value: 'The wheel is true again.' } });
        press('Minimise Note to Ida');
        expect(standing()).toEqual([]);
        expect(heard.minimised).toHaveBeenLastCalledWith(['ida']);
        expect(document.activeElement).toBe(shut(IDA));
        fireEvent.click(shut(IDA)!);
        expect(heard.minimised).toHaveBeenLastCalledWith([]);
        expect(document.activeElement).toBe(text);
        expect(text.value).toBe('The wheel is true again.');
        expect(mounted).toEqual(['ida']);
    });

    it('folds the panel open longest, says so, and keeps it a bar when there is room again', () => {
        render(<App start={NOTES} />);
        expect(standing()).toEqual(['ida', 'otto', 'lene']);
        resize(1000);
        expect(standing()).toEqual(['otto', 'lene']);
        expect(heard.minimised.mock.calls).toEqual([[['ida']]]);
        expect(screen.getByRole('status').textContent).toBe('Note to Ida minimised to make room');
        resize(1400);
        expect(standing()).toEqual(['otto', 'lene']);
        // Opened again it counts as the newest and stands at the end.
        fireEvent.click(shut(IDA)!);
        expect(standing()).toEqual(['otto', 'lene', 'ida']);
    });

    it('never puts a panel that stays back into the page when another one moves', () => {
        render(<App start={NOTES} />);
        press('Minimise Note to Ida');
        const moves = vi.spyOn(Node.prototype, 'insertBefore');
        const appends = vi.spyOn(Node.prototype, 'appendChild');
        fireEvent.click(shut(IDA)!);
        const touched = [...moves.mock.calls, ...appends.mock.calls].map(([node]) => node);
        expect(touched).not.toContain(panel(OTTO));
        expect(touched).not.toContain(panel(LENE));
        expect(touched).toContain(panel(IDA));
    });

    it('folds what has no room though a caller ignores it, and reports it once', () => {
        render(
            <PanelStack
                panels={NOTES}
                minimised={[]}
                onMinimisedChange={heard.minimised}
                renderPanel={() => null}
                onClose={heard.close}
            />,
        );
        resize(1000);
        expect(standing()).toEqual(['otto', 'lene']);
        expect(heard.minimised.mock.calls).toEqual([[['ida']]]);
        fireEvent.click(shut(IDA)!);
        expect(standing()).toEqual(['lene', 'ida']);
    });

    it('stands the newest panel and reports nothing where nothing can be measured', () => {
        width = 0;
        render(<App start={NOTES} />);
        expect(standing()).toEqual(['lene']);
        expect(heard.minimised).not.toHaveBeenCalled();
    });

    it('follows a controlled list, and focuses a panel the caller opens again', () => {
        const draw = (minimised: string[]) => (
            <PanelStack
                panels={[IDA, OTTO]}
                minimised={minimised}
                renderPanel={(shown) => <Note panel={shown} />}
                onClose={heard.close}
            />
        );
        const { rerender } = render(draw(['ida', 'otto']));
        expect(standing()).toEqual([]);
        rerender(draw(['otto']));
        expect(standing()).toEqual(['ida']);
        expect(document.activeElement).toBe(field(IDA));
    });

    it('starts from defaultMinimised and forgets a panel that leaves', () => {
        const draw = (panels: PanelStackPanel[]) => (
            <PanelStack
                panels={panels}
                defaultMinimised={['ida']}
                onMinimisedChange={heard.minimised}
                renderPanel={() => null}
                onClose={heard.close}
            />
        );
        const { rerender } = render(draw([IDA]));
        expect(standing()).toEqual([]);
        rerender(draw([]));
        expect(heard.minimised).toHaveBeenLastCalledWith([]);
        rerender(draw([IDA]));
        expect(standing()).toEqual(['ida']);
    });

    it('goes on to the next panel, then the one before, when one closes', () => {
        render(<App start={NOTES} />);
        press('Close Note to Otto');
        expect(document.activeElement).toBe(field(LENE));
        press('Close Note to Lene');
        expect(document.activeElement).toBe(field(IDA));
    });

    it('goes on to the next panel after a question the caller asked first', async () => {
        render(<App start={[IDA, OTTO]} ask />);
        press('Close Note to Ida');
        const question = await screen.findByRole('dialog', { name: 'Discard the note?' });
        fireEvent.click(within(question).getByRole('button', { name: 'Discard' }));
        await waitFor(() => expect(document.activeElement).toBe(field(OTTO)));
    });

    it('returns to the cross when the question is answered with no', async () => {
        render(<App start={[IDA]} ask />);
        press('Close Note to Ida');
        const question = await screen.findByRole('dialog', { name: 'Discard the note?' });
        fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));
        await waitFor(() => expect(document.activeElement).toBe(button('Close Note to Ida')));
    });

    it('opens on from a menu row, and closes back to its trigger', async () => {
        function Rows() {
            const [panels, setPanels] = useState<PanelStackPanel[]>([]);
            return (
                <>
                    <MenuRoot>
                        <MenuTrigger>Job</MenuTrigger>
                        <MenuContent>
                            <MenuItem onSelect={() => setPanels([IDA])}>Write</MenuItem>
                        </MenuContent>
                    </MenuRoot>
                    <PanelStack
                        panels={panels}
                        renderPanel={(shown) => <Note panel={shown} />}
                        onClose={() => setPanels([])}
                    />
                </>
            );
        }
        render(<Rows />);
        const trigger = button('Job');
        act(() => trigger.focus());
        fireEvent.keyDown(trigger, { key: 'Enter' });
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Write' }));
        await waitFor(() => expect(document.activeElement).toBe(field(IDA)));
        press('Close Note to Ida');
        expect(document.activeElement).toBe(trigger);
    });

    it('works under StrictMode', () => {
        render(
            <StrictMode>
                <App />
            </StrictMode>,
        );
        press('Write ida');
        expect(document.activeElement).toBe(field(IDA));
        expect(document.querySelectorAll('[data-slot="panel-stack-content"]')).toHaveLength(1);
        press('Minimise Note to Ida');
        expect(document.activeElement).toBe(shut(IDA));
    });

    it('takes its words from the label contract, and a consumer its class', () => {
        render(
            <UiLabelsProvider labels={{ panelStackLabel: 'Notizen' }}>
                <PanelStack
                    panels={[IDA]}
                    renderPanel={() => null}
                    onClose={heard.close}
                    className="z-20"
                    data-testid="notes"
                />
            </UiLabelsProvider>,
        );
        const region = screen.getByRole('region', { name: 'Notizen' });
        expect(region.dataset.testid).toBe('notes');
        expect(region.classList.contains('z-20')).toBe(true);
        expect(region.classList.contains('z-40')).toBe(false);
    });
});

describe('the "+N" menu of a PanelStack', () => {
    const open = () => {
        const trigger = button('More panels: 2');
        act(() => trigger.focus());
        fireEvent.click(trigger);
        expect(screen.queryByRole('menu')).toBeNull();
        fireEvent.pointerDown(trigger, { button: 0, pointerType: 'mouse' });
        return screen.findByRole('menu');
    };

    it('holds the oldest bars, oldest first', async () => {
        width = 500;
        render(<App start={NOTES} />);
        expect(standing()).toEqual(['lene']);
        expect(shut(IDA)).toBeNull();
        const menu = await open();
        const rows = within(menu).getAllByRole('menuitem');
        expect(rows.map((row) => row.textContent)).toEqual(['Note to Ida', 'Note to Otto']);
    });

    it('opens a panel from its row and gives it the focus', async () => {
        width = 500;
        render(<App start={NOTES} />);
        const menu = await open();
        fireEvent.click(within(menu).getByRole('menuitem', { name: 'Note to Ida' }));
        await waitFor(() => expect(document.activeElement).toBe(field(IDA)));
        expect(standing()).toEqual(['ida']);
        // A later close of the menu is the menu's own again.
        await open();
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        await waitFor(() => expect(document.activeElement).toBe(button('More panels: 2')));
    });
});

describe('the size of a panel of a PanelStack', () => {
    it('counts what fits with the width the caller sets', () => {
        width = 1200;
        const { unmount } = render(<App start={NOTES} />);
        expect(standing()).toEqual(['ida', 'otto', 'lene']);
        unmount();
        render(
            <PanelStack
                panels={NOTES}
                renderPanel={() => null}
                onClose={heard.close}
                style={{ '--brix-panel-stack-panel-width': '480px' } as CSSProperties}
            />,
        );
        expect(standing()).toEqual(['otto', 'lene']);
    });
});

describe('renderBar of a PanelStack', () => {
    type Draft = PanelStackPanel & { elsewhere?: boolean };
    const drafts: Draft[] = [
        { ...IDA, elsewhere: true },
        { ...OTTO, elsewhere: true },
        { ...LENE, elsewhere: false },
    ];
    const draw = (minimised: string[]) => (
        <PanelStack
            panels={drafts}
            defaultMinimised={minimised}
            renderPanel={() => null}
            renderBar={(draft) =>
                draft.elsewhere && (
                    <>
                        {draft.title} <span>open elsewhere</span>
                    </>
                )
            }
            onClose={heard.close}
        />
    );

    it('draws the bar, which is named by it, and leaves the title elsewhere', () => {
        render(draw(['ida', 'lene']));
        const bar = button('Note to Ida open elsewhere');
        expect(bar.getAttribute('aria-expanded')).toBe('false');
        expect(bar.hasAttribute('aria-label')).toBe(false);
        expect(bar.parentElement!.querySelectorAll('button')).toHaveLength(2);
        button('Close Note to Ida');
        expect(panel(OTTO)).toBeTruthy();
        // Where it draws nothing the title stands, so that no bar is without a name.
        expect(shut(LENE)).toBeTruthy();
        fireEvent.click(bar);
        expect(standing()).toEqual(['otto', 'ida']);
    });

    it('draws the rows of the "+N" menu too', async () => {
        width = 500;
        render(draw(['ida', 'otto']));
        fireEvent.pointerDown(button('More panels: 2'), { button: 0, pointerType: 'mouse' });
        const rows = within(await screen.findByRole('menu')).getAllByRole('menuitem');
        expect(rows.map((row) => row.textContent)).toEqual([
            'Note to Ida open elsewhere',
            'Note to Otto open elsewhere',
        ]);
    });

    it('changes nothing where it is not given', () => {
        render(
            <PanelStack
                panels={[IDA]}
                defaultMinimised={['ida']}
                renderPanel={() => null}
                onClose={heard.close}
            />,
        );
        expect(shut(IDA)!.innerHTML).toBe('Note to Ida');
        expect(shut(IDA)!.className).toBe(PANEL_STACK_BAR_NAME);
    });
});

describe('the height of the bars of a PanelStack', () => {
    it('is said on the page while there are bars, and taken back with the stack', () => {
        const bars = () =>
            document.documentElement.style.getPropertyValue('--brix-panel-stack-bars-height');
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.dataset.slot === 'panel-stack-bar' ? 40 : 480;
        });
        const { unmount } = render(<App start={[IDA, OTTO]} />);
        expect(bars()).toBe('0px');
        press('Minimise Note to Ida');
        expect(bars()).toBe('56px');
        fireEvent.click(shut(IDA)!);
        expect(bars()).toBe('0px');
        unmount();
        expect(bars()).toBe('');
    });
});

describe('Escape in a PanelStack', () => {
    it('minimises the panel it is in, once for a held key, and never closes', () => {
        render(<App start={[IDA, OTTO]} />);
        act(() => field(OTTO).focus());
        escape();
        expect(standing()).toEqual(['ida']);
        expect(document.activeElement).toBe(shut(OTTO));
        act(() => field(IDA).focus());
        escape({ repeat: true });
        expect(standing()).toEqual(['ida']);
        fireEvent.keyUp(document.activeElement!, { key: 'Escape' });
        escape();
        expect(standing()).toEqual([]);
        expect(heard.close).not.toHaveBeenCalled();
        // On a bar it does nothing.
        escape();
        expect(heard.close).not.toHaveBeenCalled();
    });

    it('is not taken from the page', () => {
        render(<App start={[IDA]} />);
        act(() => button('Write otto').focus());
        expect(escape()).toBe(true);
        expect(standing()).toEqual(['ida']);
    });

    it('is left to a composition and to a handler of the caller', () => {
        render(
            <PanelStack
                panels={[IDA]}
                renderPanel={(shown) => <Note panel={shown} />}
                onClose={heard.close}
                onKeyDown={(event) => {
                    if (event.shiftKey) event.preventDefault();
                }}
            />,
        );
        act(() => field(IDA).focus());
        escape({ isComposing: true });
        escape({ shiftKey: true });
        expect(standing()).toEqual(['ida']);
    });
});

describe('a composition in a PanelStack', () => {
    it('is never cut: the panel folds once it is over', async () => {
        render(<App start={[IDA, OTTO]} />);
        act(() => field(IDA).focus());
        fireEvent.compositionStart(field(IDA));
        fireEvent.click(button('Minimise Note to Ida'));
        expect(standing()).toEqual(['ida', 'otto']);
        fireEvent.compositionEnd(field(IDA));
        await waitFor(() => expect(standing()).toEqual(['otto']));
    });
});

describe('where a PanelStack is drawn', () => {
    it('goes into a provided target, and in place for null', () => {
        const frame = document.createElement('div');
        document.body.append(frame);
        const { unmount } = render(
            <PortalTargetProvider target={frame}>
                <App start={[IDA]} />
            </PortalTargetProvider>,
        );
        expect(frame.contains(panel(IDA))).toBe(true);
        unmount();
        frame.remove();
        const { container } = render(
            <PanelStack
                panels={[IDA]}
                renderPanel={() => null}
                onClose={heard.close}
                portalTarget={null}
            />,
        );
        expect(container.contains(panel(IDA))).toBe(true);
    });

    it('keeps its events from the handlers above it while it is portalled', () => {
        const above = vi.fn();
        render(
            <div onClick={above}>
                <PanelStack
                    panels={[IDA]}
                    renderPanel={() => <button>Send</button>}
                    onClose={heard.close}
                />
            </div>,
        );
        fireEvent.click(button('Send'));
        expect(above).not.toHaveBeenCalled();
    });
});

describe('one panel of a PanelStack', () => {
    it('hands one element to the session for as long as it is there, and takes it back', () => {
        const session = { enter: vi.fn(), leave: vi.fn() };
        const drawn = (open: boolean) => (
            <StackPanel
                id="ida"
                title="Note"
                open={open}
                enlarged={false}
                phone={false}
                session={session as unknown as PanelStackSession}
                labels={PANEL_STACK_LABELS}
                onMinimise={() => {}}
                onEnlarge={() => {}}
                onPress={() => {}}
                onClose={() => {}}
            >
                <input aria-label="Subject" />
            </StackPanel>
        );
        const { rerender, unmount } = render(drawn(true));
        const handed = new Set(session.enter.mock.calls.map(([, element]) => element));
        const calls = session.enter.mock.calls.length;
        expect(handed.size).toBe(1);
        expect([...handed][0].querySelector('[aria-label="Subject"]')).not.toBeNull();
        rerender(drawn(false));
        expect(session.enter).toHaveBeenCalledTimes(calls);
        unmount();
        expect(session.leave.mock.calls).toEqual([['ida']]);
    });
});
