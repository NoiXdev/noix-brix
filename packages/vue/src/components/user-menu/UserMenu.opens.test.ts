import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import MenuContent from '../menu/MenuContent.vue';
import MenuRoot from '../menu/MenuRoot.vue';
import MenuSub from '../menu/MenuSub.vue';
import MenuSubTrigger from '../menu/MenuSubTrigger.vue';
import MenuTrigger from '../menu/MenuTrigger.vue';
import UserMenu from './UserMenu.vue';
import type { UserMenuItem } from './userMenuItem';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

async function mountMenu(items: UserMenuItem[], attrs: Record<string, unknown> = {}) {
    const wrapper = mount(UserMenu, {
        props: { name: 'Mara Linden', items, ...attrs },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await wrapper.get('[data-slot="user-menu-trigger"]').trigger('click');
    await flushPromises();
    return wrapper;
}

const row = (id: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="user-menu-${id}"]`)!;
const chevron = (id: string) => row(id).querySelector('svg');

describe('UserMenu rows that open something', () => {
    it.each(['dialog', 'menu'] as const)(
        'says aria-haspopup="%s" and draws the chevron',
        async (opens) => {
            await mountMenu([{ id: 'status', label: 'Change status…', opens }]);

            expect(row('status').getAttribute('aria-haspopup')).toBe(opens);
            expect(chevron('status')?.getAttribute('aria-hidden')).toBe('true');
            expect(row('status').lastElementChild?.contains(chevron('status'))).toBe(true);
        },
    );

    it('draws the very chevron a sub-menu trigger draws', async () => {
        await mountMenu([{ id: 'status', label: 'Change status…', opens: 'dialog' }]);

        expect(chevron('status')?.getAttribute('class')).toBe('size-4');
        expect(chevron('status')?.querySelector('path')?.getAttribute('d')).toBe('m9 18 6-6-6-6');
    });

    it('draws neither without opens', async () => {
        await mountMenu([{ id: 'status', label: 'Change status…' }]);

        expect(row('status').hasAttribute('aria-haspopup')).toBe(false);
        expect(chevron('status')).toBe(null);
    });

    it('draws the hint, then the chevron, and still names the hint', async () => {
        await mountMenu([{ id: 'status', label: 'Change status…', hint: 'Away', opens: 'dialog' }]);

        const hint = row('status').querySelector('[data-slot="user-menu-hint"]')!;
        expect(hint.textContent?.trim()).toBe('Away');
        expect(row('status').getAttribute('aria-describedby')).toBe(hint.id);
        expect(chevron('status')).not.toBe(null);
        expect(chevron('status')?.getAttribute('aria-hidden')).toBe('true');
        expect(hint.nextElementSibling).toBe(chevron('status'));
    });

    it('leaves a row with a hint alone unchanged', async () => {
        await mountMenu([{ id: 'status', label: 'Change status…', hint: 'Away' }]);

        expect(row('status').lastElementChild?.getAttribute('data-slot')).toBe('user-menu-hint');
        expect(chevron('status')).toBe(null);
    });

    it('draws exactly the glyph a sub-menu trigger draws, under a right-to-left page', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            const host = defineComponent({
                setup: () => () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, null, () =>
                            h(MenuSub, null, () =>
                                h(MenuSubTrigger, { 'data-testid': 'sub' }, () => 'More'),
                            ),
                        ),
                    ]),
            });
            const sub = mount(host, { attachTo: document.body });
            await flushPromises();
            const expected = document.body.querySelector('[data-testid="sub"] svg')?.outerHTML;
            sub.unmount();
            document.body.innerHTML = '';
            expect(expected).toContain('m9 18 6-6-6-6');

            await mountMenu([{ id: 'status', label: 'Change status…', opens: 'dialog' }]);
            expect(chevron('status')?.outerHTML).toBe(expected);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    it('still emits select when chosen', async () => {
        const wrapper = await mountMenu([
            { id: 'status', label: 'Change status…', opens: 'dialog' },
        ]);

        row('status').click();
        await flushPromises();
        expect(wrapper.emitted('select')?.[0]).toEqual(['status']);
    });
});
