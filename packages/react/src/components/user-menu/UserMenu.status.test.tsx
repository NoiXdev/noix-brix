import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { PresenceChip, UserMenu } from '../../index';

installDomShims();

const items = [
    { id: 'profile', label: 'Profile' },
    { id: 'status', label: 'Change status…' },
];
const leave = { id: 'sign-out', label: 'Sign out' };

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

/** The engine mounts a panel on a layout effect and moves the focus on a zero-delay timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

type Props = Partial<Parameters<typeof UserMenu>[0]>;

async function mountMenu(props: Props = {}) {
    const result = render(
        <UserMenu
            name="Mara Linden"
            secondary="Front desk"
            items={items}
            leave={leave}
            {...props}
        />,
    );
    await settle();
    return result;
}

const chip = <PresenceChip presence="available" />;
const body = document.body;
const trigger = () => body.querySelector<HTMLButtonElement>('[data-slot="user-menu-trigger"]')!;
const panel = () => body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const identity = () => body.querySelector<HTMLElement>('[data-slot="user-menu-identity"]');
const status = () => body.querySelector<HTMLElement>('[data-slot="user-menu-status"]');
const rowList = () => body.querySelector<HTMLElement>('[data-slot="user-menu-rows"]');

/** The engine opens on a primary-button pointer down, where the Vue family opens on the click. */
async function open(): Promise<void> {
    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

/** The identity's markup with the ids the instance generates and the avatar's gradient taken out. */
function markup(element: HTMLElement | null): string {
    return (element?.outerHTML ?? '').replace(/ id="[^"]*"/g, '').replace(/ style="[^"]*"/g, '');
}

describe('UserMenu with a status', () => {
    it.each(['avatar', 'row'] as const)(
        'draws the status in the head under the quiet line, behind the %s trigger',
        async (kind) => {
            await mountMenu({ trigger: kind, status: chip });
            await open();

            const lines = [...identity()!.querySelectorAll('[data-slot^="user-menu-"]')].map(
                (element) => element.getAttribute('data-slot'),
            );
            expect(lines).toEqual(['user-menu-secondary', 'user-menu-status']);
            expect(status()?.querySelector('[data-slot="presence-chip"]')).not.toBe(null);
            expect(status()?.className).toBe(
                'text-muted-foreground mt-1 flex min-w-0 max-w-full items-center gap-1.5 text-[11px]',
            );
        },
    );

    it('describes the menu panel by the status, and its role stays the menu', async () => {
        await mountMenu({ status: chip });
        await open();

        const menu = panel()!;
        expect(menu.getAttribute('role')).toBe('menu');
        expect(status()?.id).toMatch(/-status$/);
        expect(menu.getAttribute('aria-describedby')).toBe(status()?.id);
        expect(document.getElementById(menu.getAttribute('aria-describedby')!)).toBe(status());
    });

    it('describes the dialog by the status when the panel holds content, never the rows', async () => {
        await mountMenu({
            status: chip,
            content: (
                <button id="go" type="button">
                    Go
                </button>
            ),
        });
        await open();

        const dialog = panel()!;
        expect(dialog.getAttribute('role')).toBe('dialog');
        expect(dialog.getAttribute('aria-describedby')).toBe(status()?.id);
        expect(identity()?.contains(status())).toBe(true);
        expect(rowList()?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('draws the status when there is no quiet line, and the head the name and the status', async () => {
        await mountMenu({ secondary: undefined, status: 'Available' });
        await open();

        expect(identity()?.querySelector('[data-slot="user-menu-secondary"]')).toBe(null);
        expect(status()?.textContent).toBe('Available');
    });

    it('never draws the status in the row trigger, whose description stays the quiet line', async () => {
        await mountMenu({ trigger: 'row', status: chip, 'aria-describedby': 'own-hint' });
        const button = trigger();
        expect(button.querySelector('[data-slot="user-menu-status"]')).toBe(null);
        expect(button.querySelector('[data-slot="presence-chip"]')).toBe(null);
        // The prop is the family's: it never falls through to the button as an attribute.
        expect(button.hasAttribute('status')).toBe(false);
        expect(button.getAttribute('aria-describedby')).toMatch(/^own-hint \S+-secondary$/);

        await open();
        expect(button.querySelector('[data-slot="user-menu-status"]')).toBe(null);
        expect(status()).not.toBe(null);
    });
});

describe('UserMenu without a status', () => {
    it('draws the head it drew before, and the panel is described by nothing', async () => {
        await mountMenu();
        await open();

        expect(status()).toBe(null);
        expect(panel()?.hasAttribute('aria-describedby')).toBe(false);
        expect(markup(identity())).toMatchInlineSnapshot(
            `"<div data-slot="user-menu-identity" class="flex items-center gap-3 px-2.5 py-2"><div data-testid="record-avatar" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden text-sm font-bold rounded-full size-10">ML</div><div class="min-w-0"><div class="text-popover-foreground truncate text-[13px] font-semibold">Mara Linden</div><div data-slot="user-menu-secondary" class="text-muted-foreground truncate text-[11px]">Front desk</div></div></div>"`,
        );
    });

    it('describes the dialog by nothing when the panel holds content alone', async () => {
        await mountMenu({
            content: (
                <button id="go" type="button">
                    Go
                </button>
            ),
        });
        await open();

        expect(panel()?.getAttribute('role')).toBe('dialog');
        expect(panel()?.hasAttribute('aria-describedby')).toBe(false);
    });

    it.each([null, false, ''])('draws a status of %j as no status', async (nothing) => {
        await mountMenu({ status: nothing });
        await open();

        expect(status()).toBe(null);
        expect(panel()?.hasAttribute('aria-describedby')).toBe(false);
    });
});
