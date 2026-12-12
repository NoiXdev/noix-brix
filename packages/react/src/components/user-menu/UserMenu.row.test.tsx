import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { UserMenu } from './UserMenu';
import type { UserMenuItem } from './userMenuItem';

installDomShims();

const items: UserMenuItem[] = [
    {
        kind: 'link',
        id: 'account',
        label: 'Account and security',
        href: 'https://hub.example.org/me',
    },
    { kind: 'link', id: 'hub', label: 'Workshop hub', href: '/hub', target: '_blank' },
    { kind: 'link', id: 'profile', label: 'Profile', href: '/account' },
    { kind: 'link', id: 'bad', label: 'Broken', href: 'http://[' },
    { id: 'help', label: 'Help' },
];
const leave = { id: 'sign-out', label: 'Sign out' };

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
type Props = Partial<Parameters<typeof UserMenu>[0]>;
async function mountMenu(props: Props = {}) {
    const result = render(
        <UserMenu
            name="Pavel Idris"
            secondary="pavel@example.org"
            items={items}
            leave={leave}
            {...props}
        />,
    );
    await settle();
    return result;
}
const trigger = () =>
    document.body.querySelector<HTMLButtonElement>('[data-slot="user-menu-trigger"]')!;
const row = (id: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="user-menu-${id}"]`)!;
async function open(): Promise<void> {
    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}
const classes = (element: Element) => (element.getAttribute('class') ?? '').split(/\s+/);

describe('UserMenu without the new props', () => {
    it("keeps today's avatar trigger", async () => {
        await mountMenu();
        expect(trigger().outerHTML).toMatchInlineSnapshot(
            `"<button data-slot="user-menu-trigger" data-trigger="avatar" aria-label="Pavel Idris" class="focus-visible:ring-ring focus-visible:ring-offset-background rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2" type="button" id="radix-_r_1_" aria-haspopup="menu" aria-expanded="false" data-state="closed"><div data-testid="record-avatar" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden font-bold rounded-full size-8 text-xs" style="background: linear-gradient(135deg, var(--primary), color-mix(in oklab, var(--primary) 65%, var(--brand-alt)));">PI</div></button>"`,
        );
    });

    it("keeps today's link rows", async () => {
        await mountMenu({
            items: [{ kind: 'link', id: 'profile', label: 'Profile', href: '/account' }],
        });
        await open();
        expect(row('profile').outerHTML).toMatchInlineSnapshot(
            `"<a href="/account" data-testid="user-menu-profile" role="menuitem" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" tabindex="-1" data-orientation="vertical" data-radix-collection-item=""><span>Profile</span></a>"`,
        );
    });
});

describe('UserMenu, the row trigger', () => {
    it('draws the row trigger, named by the name and described by the secondary line', async () => {
        await mountMenu({ trigger: 'row' });
        const button = trigger();
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-label')).toBe('Pavel Idris');
        const secondary = document.getElementById(button.getAttribute('aria-describedby')!)!;
        expect(secondary.textContent).toBe('pavel@example.org');
        expect(classes(button)).toEqual(
            expect.arrayContaining([
                'w-full',
                'hover:bg-sidebar-accent',
                'focus-visible:ring-inset',
                'focus-visible:ring-ring',
            ]),
        );
        expect(button.textContent).toContain('Pavel Idris');
        expect(button.querySelector('svg')).not.toBeNull();
    });

    // Fails if: a consumer's description takes the secondary line out of the trigger's description.
    it('keeps the secondary line beside a consumer’s description', async () => {
        await mountMenu({ trigger: 'row', 'aria-describedby': 'mine' } as Props);
        const ids = trigger().getAttribute('aria-describedby')!.split(' ');
        expect(ids[0]).toBe('mine');
        expect(ids).toHaveLength(2);
        expect(document.getElementById(ids[1]!)!.textContent).toBe('pavel@example.org');
    });

    it('draws no description without a secondary line', async () => {
        await mountMenu({ trigger: 'row', secondary: undefined });
        expect(trigger().getAttribute('aria-describedby')).toBeNull();
    });

    it("keeps a consumer's ref on the row trigger", async () => {
        const ref = createRef<HTMLButtonElement>();
        await mountMenu({ trigger: 'row', ref });
        expect(ref.current).toBe(trigger());
    });

    it('opens a row trigger upward', async () => {
        await mountMenu({ trigger: 'row' });
        await open();
        expect(
            document.body.querySelector('[data-slot="menu-content"]')!.getAttribute('data-side'),
        ).toBe('top');
        cleanup();
        await mountMenu({ trigger: 'row', side: 'bottom' });
        await open();
        expect(
            document.body.querySelector('[data-slot="menu-content"]')!.getAttribute('data-side'),
        ).toBe('bottom');
    });
});

describe('UserMenu, outside links', () => {
    it('marks a link to another origin', async () => {
        await mountMenu();
        await open();
        expect(row('account').querySelector('svg[aria-hidden="true"]')).not.toBeNull();
        expect(row('profile').querySelector('svg')).toBeNull();
        expect(row('bad').querySelector('svg')).toBeNull();
        expect(row('hub').querySelector('svg')).toBeNull();
    });

    it('says a new tab opens', async () => {
        await mountMenu();
        await open();
        expect(row('hub').querySelector('.sr-only')?.textContent).toBe(', opens in a new tab');
        expect(row('hub').getAttribute('rel')).toBe('noopener noreferrer');
        expect(row('account').querySelector('.sr-only')).toBeNull();
    });
});
