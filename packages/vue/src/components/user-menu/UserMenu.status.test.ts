import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { Comment, h, type Slot } from 'vue';
import UserMenu from './UserMenu.vue';
import { PresenceChip } from '../presence';

const items = [
    { id: 'profile', label: 'Profile' },
    { id: 'status', label: 'Change status…' },
];
const leave = { id: 'sign-out', label: 'Sign out' };

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function mountMenu(props: Record<string, unknown> = {}, slots: Record<string, Slot | string> = {}) {
    const wrapper = mount(UserMenu, {
        props: { name: 'Mara Linden', secondary: 'Front desk', items, leave, ...props },
        slots,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const chip: Slot = () => [h(PresenceChip, { presence: 'available' })];
const trigger = (wrapper: VueWrapper) =>
    wrapper.get<HTMLButtonElement>('[data-slot="user-menu-trigger"]');
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const identity = () => document.body.querySelector<HTMLElement>('[data-slot="user-menu-identity"]');
const status = () => document.body.querySelector<HTMLElement>('[data-slot="user-menu-status"]');
const rowList = () => document.body.querySelector<HTMLElement>('[data-slot="user-menu-rows"]');

async function open(wrapper: VueWrapper) {
    await trigger(wrapper).trigger('click');
    await flushPromises();
}

/**
 * The identity's markup with the ids the instance generates, the avatar's inline gradient and
 * Vue's comments taken out.
 */
function markup(element: HTMLElement | null): string {
    return (element?.outerHTML ?? '')
        .replace(/ id="[^"]*"/g, '')
        .replace(/ style="[^"]*"/g, '')
        .replace(/<!--[\s\S]*?-->/g, '');
}

describe('UserMenu with a status slot', () => {
    it.each(['avatar', 'row'] as const)(
        'draws the status in the head under the quiet line, behind the %s trigger',
        async (kind) => {
            const wrapper = mountMenu({ trigger: kind }, { status: chip });
            await open(wrapper);

            const head = identity()!;
            const lines = [...head.querySelectorAll('[data-slot^="user-menu-"]')].map((element) =>
                element.getAttribute('data-slot'),
            );
            expect(lines).toEqual(['user-menu-secondary', 'user-menu-status']);
            expect(status()?.querySelector('[data-slot="presence-chip"]')).not.toBe(null);
            expect(status()?.className).toBe(
                'text-muted-foreground mt-1 flex min-w-0 max-w-full items-center gap-1.5 text-[11px]',
            );
        },
    );

    it('describes the menu panel by the status, and its role stays the menu', async () => {
        const wrapper = mountMenu({}, { status: chip });
        await open(wrapper);

        const menu = panel()!;
        expect(menu.getAttribute('role')).toBe('menu');
        expect(status()?.id).toMatch(/-status$/);
        expect(menu.getAttribute('aria-describedby')).toBe(status()?.id);
        expect(document.getElementById(menu.getAttribute('aria-describedby')!)).toBe(status());
    });

    it('describes the dialog by the status when the panel holds content, never the rows', async () => {
        const wrapper = mountMenu({}, { status: chip, content: '<button id="go">Go</button>' });
        await open(wrapper);

        const dialog = panel()!;
        expect(dialog.getAttribute('role')).toBe('dialog');
        expect(dialog.getAttribute('aria-describedby')).toBe(status()?.id);
        expect(identity()?.contains(status())).toBe(true);
        expect(rowList()?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('draws the status when there is no quiet line, and the head the name and the status', async () => {
        const wrapper = mountMenu({ secondary: undefined }, { status: 'Available' });
        await open(wrapper);

        expect(identity()?.querySelector('[data-slot="user-menu-secondary"]')).toBe(null);
        expect(status()?.textContent).toBe('Available');
    });

    it('never draws the status in the row trigger, whose description stays the quiet line', async () => {
        const wrapper = mountMenu(
            { trigger: 'row', 'aria-describedby': 'own-hint' },
            { status: chip },
        );
        const button = trigger(wrapper);
        expect(button.find('[data-slot="user-menu-status"]').exists()).toBe(false);
        expect(button.find('[data-slot="presence-chip"]').exists()).toBe(false);
        expect(button.attributes('aria-describedby')).toMatch(/^own-hint \S+-secondary$/);

        await open(wrapper);
        expect(button.find('[data-slot="user-menu-status"]').exists()).toBe(false);
        expect(status()).not.toBe(null);
    });
});

describe('UserMenu without a status', () => {
    it('draws the head it drew before, and the panel is described by nothing', async () => {
        const wrapper = mountMenu();
        await open(wrapper);

        expect(status()).toBe(null);
        expect(panel()?.hasAttribute('aria-describedby')).toBe(false);
        expect(markup(identity())).toMatchInlineSnapshot(
            `"<div data-slot="user-menu-identity" class="flex items-center gap-3 px-2.5 py-2"><div data-testid="record-avatar" data-slot="record-avatar" class="text-primary-foreground flex shrink-0 items-center justify-center overflow-hidden text-sm font-bold rounded-full size-10">ML</div><div class="min-w-0"><div class="text-popover-foreground truncate text-[13px] font-semibold">Mara Linden</div><div data-slot="user-menu-secondary" class="text-muted-foreground truncate text-[11px]">Front desk</div></div></div>"`,
        );
    });

    it('describes the dialog by nothing when the panel holds content alone', async () => {
        const wrapper = mountMenu({}, { content: '<button id="go">Go</button>' });
        await open(wrapper);

        expect(panel()?.getAttribute('role')).toBe('dialog');
        expect(panel()?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('draws a status slot that renders nothing as no status', async () => {
        const wrapper = mountMenu({}, { status: () => [] });
        await open(wrapper);

        expect(status()).toBe(null);
        expect(panel()?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('draws a status slot that renders a comment alone as no status', async () => {
        const wrapper = mountMenu({}, { status: () => [h(Comment, 'v-if')] });
        await open(wrapper);

        expect(status()).toBe(null);
        expect(panel()?.hasAttribute('aria-describedby')).toBe(false);
    });
});
