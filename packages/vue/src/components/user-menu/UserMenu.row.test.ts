import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import UserMenu from './UserMenu.vue';
import type { UserMenuItem } from './userMenuItem';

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

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function mountMenu(props: Record<string, unknown> = {}) {
    const wrapper = mount(UserMenu, {
        props: { name: 'Pavel Idris', secondary: 'pavel@example.org', items, leave, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}
const trigger = (wrapper: VueWrapper) => wrapper.get('[data-slot="user-menu-trigger"]');
const row = (id: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="user-menu-${id}"]`)!;
async function open(wrapper: VueWrapper) {
    await trigger(wrapper).trigger('click');
    await flushPromises();
}

describe('UserMenu without the new props', () => {
    // Fails if: a menu that does not ask for the row trigger draws anything but today's avatar.
    it("keeps today's avatar trigger", () => {
        expect(trigger(mountMenu()).element.outerHTML).toMatchInlineSnapshot(`
          "<button id="reka-dropdown-menu-trigger-v-1" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-slot="user-menu-trigger" data-trigger="avatar" aria-label="Pavel Idris" class="focus-visible:ring-ring focus-visible:ring-offset-background rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2"><div data-testid="record-avatar" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden font-bold rounded-full size-8 text-xs" style="background: linear-gradient(
                          135deg,
                          var(--primary),
                          color-mix(in oklab, var(--primary) 65%, var(--brand-alt))
                      );">PI</div></button>"
        `);
    });

    // Fails if: a row that is not a link to another site or a new tab gains a glyph or a word.
    it("keeps today's link rows", async () => {
        const wrapper = mountMenu({
            items: [{ kind: 'link', id: 'profile', label: 'Profile', href: '/account' }],
        });
        await open(wrapper);
        expect(row('profile').outerHTML).toMatchInlineSnapshot(
            `"<a data-reka-collection-item="" role="menuitem" tabindex="-1" data-slot="menu-item" class="group/item relative flex cursor-default items-center gap-4 rounded-md px-2.5 py-2 text-[12.5px] outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:ring-2 data-highlighted:ring-inset data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 justify-between whitespace-nowrap" href="/account" data-testid="user-menu-profile"><span>Profile</span><!--v-if--></a>"`,
        );
    });
});

describe('UserMenu, the row trigger', () => {
    it('draws the row trigger, named by the name and described by the secondary line', () => {
        const button = trigger(mountMenu({ trigger: 'row' }));
        expect(button.attributes('type')).toBe('button');
        expect(button.attributes('aria-label')).toBe('Pavel Idris');
        const described = button.attributes('aria-describedby')!;
        const secondary = document.getElementById(described)!;
        expect(secondary.textContent).toBe('pavel@example.org');
        expect(button.classes()).toEqual(
            expect.arrayContaining([
                'w-full',
                'hover:bg-sidebar-accent',
                'focus-visible:ring-inset',
                'focus-visible:ring-ring',
            ]),
        );
        expect(button.text()).toContain('Pavel Idris');
        expect(button.find('svg').exists()).toBe(true);
    });

    // Fails if: a consumer's description takes the secondary line out of the trigger's description.
    it('keeps the secondary line beside a consumer’s description', () => {
        const wrapper = mount(UserMenu, {
            props: {
                name: 'Pavel Idris',
                secondary: 'pavel@example.org',
                items,
                leave,
                trigger: 'row',
            },
            attrs: { 'aria-describedby': 'mine' },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        const ids = trigger(wrapper).attributes('aria-describedby')!.split(' ');
        expect(ids[0]).toBe('mine');
        expect(ids).toHaveLength(2);
        expect(document.getElementById(ids[1]!)!.textContent).toBe('pavel@example.org');
    });

    it('draws no description without a secondary line', () => {
        const button = trigger(mountMenu({ trigger: 'row', secondary: undefined }));
        expect(button.attributes('aria-describedby')).toBeUndefined();
    });

    it('opens a row trigger upward', async () => {
        const wrapper = mountMenu({ trigger: 'row' });
        await open(wrapper);
        expect(
            document.body.querySelector('[data-slot="menu-content"]')!.getAttribute('data-side'),
        ).toBe('top');
        mounted.splice(0).forEach((each) => each.unmount());
        const below = mountMenu({ trigger: 'row', side: 'bottom' });
        await open(below);
        expect(
            document.body.querySelector('[data-slot="menu-content"]')!.getAttribute('data-side'),
        ).toBe('bottom');
    });
});

describe('UserMenu, outside links', () => {
    it('marks a link to another origin', async () => {
        await open(mountMenu());
        expect(row('account').querySelector('svg[aria-hidden="true"]')).not.toBeNull();
        expect(row('profile').querySelector('svg')).toBeNull();
        expect(row('bad').querySelector('svg')).toBeNull();
        expect(row('hub').querySelector('svg')).toBeNull();
    });

    it('says a new tab opens', async () => {
        await open(mountMenu());
        const hidden = row('hub').querySelector('.sr-only');
        expect(hidden?.textContent).toBe(', opens in a new tab');
        expect(row('hub').getAttribute('rel')).toBe('noopener noreferrer');
        expect(row('account').querySelector('.sr-only')).toBeNull();
    });
});
