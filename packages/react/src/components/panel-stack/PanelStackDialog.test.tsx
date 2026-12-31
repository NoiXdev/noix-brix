import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PopoverPanel } from '../popover-panel';
import { installDomShims } from '../../test/dom';
import { PanelStack, type PanelStackPanel, type PanelStackProps } from './index';

installDomShims();

/** A panel drawn in the shipped dialog: enlarged beside the row, or open on a phone. */
let phone = false;
const phones = new Set<() => void>();
const note = (name: string): PanelStackPanel => ({
    id: name.toLowerCase(),
    title: `Note to ${name}`,
});
const IDA = note('Ida');
const OTTO = note('Otto');
const LENE = note('Lene');

let built: string[] = [];
function Note({ panel }: { panel: PanelStackPanel }) {
    useState(() => built.push(panel.id));
    const [open, setOpen] = useState(false);
    return (
        <>
            <input aria-label={`Subject ${panel.id}`} />
            <PopoverPanel
                open={open}
                onOpenChange={setOpen}
                trigger={<button>Parts {panel.id}</button>}
                panel={<button>Chain {panel.id}</button>}
            />
            <button>Send {panel.id}</button>
        </>
    );
}
const heard = { enlarged: vi.fn(), minimised: vi.fn(), close: vi.fn() };
function App({
    start,
    ...rest
}: { start: PanelStackPanel[] } & Partial<PanelStackProps<PanelStackPanel>>) {
    const [panels, setPanels] = useState(start);
    return (
        <>
            <button onClick={() => setPanels((now) => [...now, LENE])}>Write lene</button>
            <PanelStack
                panels={panels}
                renderPanel={(panel) => <Note panel={panel} />}
                onEnlargedChange={heard.enlarged}
                onMinimisedChange={heard.minimised}
                onClose={(id) => {
                    heard.close(id);
                    setPanels((now) => now.filter((panel) => panel.id !== id));
                }}
                {...rest}
            />
        </>
    );
}

const nameOf = (element: Element): string | null =>
    document.getElementById(element.getAttribute('aria-labelledby') ?? '')?.textContent ??
    element.getAttribute('aria-label') ??
    element.textContent;
const named = (name: string) =>
    [...document.querySelectorAll<HTMLElement>('button')].find(
        (element) => nameOf(element) === name,
    )!;
function press(name: string): void {
    act(() => named(name).focus());
    fireEvent.click(named(name));
}
const field = (who: PanelStackPanel) =>
    document.querySelector<HTMLInputElement>(`[aria-label="Subject ${who.id}"]`)!;
const large = () => document.querySelector<HTMLElement>('[data-slot="panel-stack-dialog"]');
const dialog = () => large()?.closest<HTMLElement>('[role="dialog"]') ?? null;
const shell = (who: PanelStackPanel) =>
    document.querySelector<HTMLElement>(`[role="dialog"][data-panel="${who.id}"]`)!;
const later = () => act(async () => void (await new Promise((done) => setTimeout(done, 5))));

beforeEach(() => {
    phone = false;
    built = [];
    Object.values(heard).forEach((spy) => spy.mockClear());
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1400);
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
    cleanup();
    phones.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('an enlarged panel', () => {
    it('is the same content in a modal dialog, with its place in the row kept', async () => {
        render(<App start={[IDA, OTTO]} />);
        const content = field(IDA);
        fireEvent.change(content, { target: { value: 'The wheel is true.' } });
        press('Enlarge Note to Ida');
        await later();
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
        render(<App start={[IDA, OTTO]} defaultEnlarged="ida" />);
        await later();
        press('Shrink Note to Ida');
        await later();
        expect(heard.enlarged.mock.calls).toEqual([[null]]);
        expect(dialog()).toBeNull();
        expect(shell(IDA).contains(field(IDA))).toBe(true);
        expect(document.activeElement).toBe(named('Enlarge Note to Ida'));
    });

    it('shrinks on Escape, and folds only on the next one', async () => {
        render(<App start={[IDA]} defaultEnlarged="ida" />);
        await later();
        act(() => field(IDA).focus());
        fireEvent.keyDown(field(IDA), { key: 'Escape' });
        await later();
        expect(dialog()).toBeNull();
        expect(shell(IDA).hidden).toBe(false);
        expect(heard.minimised).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(field(IDA));
        fireEvent.keyUp(field(IDA), { key: 'Escape' });
        fireEvent.keyDown(field(IDA), { key: 'Escape' });
        expect(shell(IDA).hidden).toBe(true);
    });

    it('shrinks on a press on the scrim, and not on one in it or in a layer of its own', async () => {
        render(<App start={[IDA]} defaultEnlarged="ida" />);
        await later();
        const down = async (target: Element) => {
            fireEvent.pointerDown(target, { button: 0, pointerType: 'mouse' });
            fireEvent.pointerUp(target, { button: 0, pointerType: 'mouse' });
            fireEvent.click(target);
            await later();
        };
        await down(field(IDA));
        expect(dialog()).not.toBeNull();
        await down(named('Parts ida'));
        await down(named('Chain ida'));
        expect(dialog()).not.toBeNull();
        press('Parts ida');
        await later();
        await down(screen.getByTestId('dialog-overlay'));
        await waitFor(() => expect(dialog()).toBeNull());
        expect(heard.close).not.toHaveBeenCalled();
    });

    it('keeps Tab inside', async () => {
        // Buttons alone: jsdom answers a list of selectors one selector after the other.
        render(
            <App
                start={[IDA]}
                defaultEnlarged="ida"
                renderPanel={() => <button>Send ida</button>}
            />,
        );
        await later();
        const first = named('Minimise Note to Ida');
        const last = named('Send ida');
        act(() => last.focus());
        fireEvent.keyDown(last, { key: 'Tab' });
        expect(document.activeElement).toBe(first);
        fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
        expect(document.activeElement).toBe(last);
    });

    it('goes to its bar when it is minimised', async () => {
        render(<App start={[IDA]} defaultEnlarged="ida" />);
        await later();
        press('Minimise Note to Ida');
        await later();
        expect(heard.enlarged.mock.calls).toEqual([[null]]);
        expect(heard.minimised.mock.calls).toEqual([[['ida']]]);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(named('Note to Ida'));
    });

    it('is forgotten when it closes, and the next panel takes the focus', async () => {
        render(<App start={[IDA, OTTO]} defaultEnlarged="ida" />);
        await later();
        press('Close Note to Ida');
        await later();
        expect(heard.enlarged.mock.calls).toEqual([[null]]);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(field(OTTO));
    });

    it('never folds for want of room', () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
        render(<App start={[IDA, OTTO]} defaultEnlarged="ida" />);
        expect(shell(IDA).hidden).toBe(false);
        expect(shell(OTTO).hidden).toBe(true);
    });

    it('stays where a caller holds it', async () => {
        render(<App start={[IDA]} enlarged="ida" />);
        await later();
        press('Shrink Note to Ida');
        await later();
        expect(heard.enlarged.mock.calls).toEqual([[null]]);
        expect(dialog()).not.toBeNull();
    });
});

describe('a panel on a phone', () => {
    it('fills the screen, has no Enlarge, and folds on Escape', async () => {
        phone = true;
        render(<App start={[IDA, OTTO]} />);
        await later();
        expect(dialog()!.contains(field(OTTO))).toBe(true);
        expect(document.activeElement).toBe(field(OTTO));
        expect(dialog()!.classList.contains('h-[100dvh]')).toBe(true);
        expect(shell(OTTO).hidden).toBe(true);
        expect(named('Enlarge Note to Otto')).toBeUndefined();
        act(() => field(OTTO).focus());
        fireEvent.keyDown(field(OTTO), { key: 'Escape' });
        await later();
        expect(dialog()).toBeNull();
        expect(heard.minimised.mock.lastCall![0]).toContain('otto');
        expect(heard.enlarged).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(named('Note to Otto'));
        fireEvent.keyUp(document.activeElement!, { key: 'Escape' });
        press('Note to Otto');
        await later();
        expect(document.activeElement).toBe(field(OTTO));
    });

    it('takes the content of a panel that opens while another one is up', async () => {
        phone = true;
        const { rerender } = render(<App key="app" start={[IDA, OTTO]} minimised={['otto']} />);
        await later();
        expect(dialog()!.contains(field(IDA))).toBe(true);
        rerender(<App key="app" start={[IDA, OTTO]} minimised={['ida']} />);
        await later();
        expect(dialog()!.contains(field(OTTO))).toBe(true);
        expect(shell(IDA).contains(field(IDA))).toBe(true);
        expect(document.activeElement).toBe(field(OTTO));
        expect(built).toEqual(['ida', 'otto']);
    });

    it('moves the open panel over when the window becomes one', async () => {
        render(<App start={[IDA, OTTO]} />);
        const content = field(OTTO);
        phone = true;
        act(() => phones.forEach((told) => told()));
        await later();
        expect(dialog()!.contains(content)).toBe(true);
        phone = false;
        act(() => phones.forEach((told) => told()));
        await later();
        expect(dialog()).toBeNull();
        expect(shell(OTTO).contains(content)).toBe(true);
    });
});
