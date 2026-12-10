import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import DropdownView from './DropdownView.vue';

enableAutoUnmount(afterEach);

async function declared(): Promise<OpenState[]> {
    const page = mount(DropdownView, { attachTo: document.body });
    await flushPromises();

    return page.findComponent(FamilyPage).props('openStates') ?? [];
}

const panels = (): number => document.body.querySelectorAll('[role="menu"]').length;

describe('the dropdown page', () => {
    it('renders its sections and a closed trigger for each demonstration', async () => {
        const page = mount(DropdownView, { attachTo: document.body });
        await flushPromises();

        const text = page.text();
        expect(text).toContain('Dropdown');
        expect(text).toContain('Actions, separators and a hint column');
        expect(text).toContain('Headings, radio rows and tickable rows');
        expect(text).toContain('Sub-menus');
        expect(text).toContain('Link rows');
        expect(text).toContain('Driven from outside, and a trigger of your own');
        expect(text).toContain("Beside a form's actions");
        expect(text).toContain('Usage');
        // The panel is drawn only while open, so a closed page holds no menu.
        expect(panels()).toBe(0);
    });

    // Reddened by dropping a state: a surface silently unmeasured is the defect the walk exists
    // to prevent.
    it('declares the three surfaces the contrast walk is to measure', async () => {
        expect((await declared()).map((state) => state.name)).toEqual([
            'the dropdown open, the first row highlighted',
            'a sub-panel over the dropdown, a row of it highlighted',
            'headings, radio rows and tickable rows open',
        ]);
    });

    // Driving them in turn is what the walk does: the next open refuses outright if the
    // previous state left a panel standing. Reddened by any state whose panel does not open
    // under the keys it sends, or whose close leaves one behind.
    it('opens and closes each declared surface in turn, as the walk drives them', async () => {
        const states = await declared();
        expect(panels()).toBe(0);

        for (const state of states) {
            await state.open();
            expect(panels(), `${state.name}: panels on the page`).toBeGreaterThan(0);
            await state.close();
            expect(panels(), `${state.name}: panels left behind`).toBe(0);
        }
    });

    it('draws the sub-panel over the panel that holds its trigger, not inside it', async () => {
        const cascade = (await declared())[1]!;
        await cascade.open();

        expect(panels()).toBe(2);
        const [above, sub] = [...document.body.querySelectorAll('[role="menu"]')];
        expect(above?.contains(sub ?? null)).toBe(false);
        await cascade.close();
    });

    it('shows a heading naming the radio rows it wraps once the groups are open', async () => {
        const state = (await declared())[2]!;
        await state.open();

        const group = document.body.querySelector<HTMLElement>('[role="group"]');
        const name = document.getElementById(group?.getAttribute('aria-labelledby') ?? '');
        expect(name?.textContent).toBe('Sort by');
        expect(group?.querySelectorAll('[role="menuitemradio"]')).toHaveLength(3);
        await state.close();
    });

    // Reddened by dropping the `preventDefault` from the check row in `DropdownItems.vue`: the
    // first tick closes the panel (open panels 1 to 0), as measured on this page before the fix,
    // and the second row is gone.
    it('keeps the groups panel open while two rows are ticked, then closes it on a radio pick', async () => {
        const page = mount(DropdownView, { attachTo: document.body });
        await flushPromises();
        const trigger = page.get('[data-testid="dd-groups"]');
        expect(trigger.attributes('data-slot')).toBe('button');

        (trigger.element as HTMLElement).focus();
        await trigger.trigger('keydown', { key: 'ArrowDown' });
        await flushPromises();
        expect(panels()).toBe(1);

        for (const id of ['dd-groups-parts', 'dd-groups-labour']) {
            document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`)?.click();
            await flushPromises();
            expect(panels(), `after ticking ${id}`).toBe(1);
            expect(trigger.attributes('aria-expanded')).toBe('true');
        }
        expect(page.text()).toMatch(/showing\s+labour/);

        document.body
            .querySelector<HTMLElement>('[role="menuitemradio"]:not([aria-checked="true"])')
            ?.click();
        await flushPromises();
        expect(panels()).toBe(0);
    });

    // Reddened by swapping the two glyphs, or by not handing the slot its `open`: the trigger
    // would read the same in both states.
    it('draws the slot trigger as an ellipsis while closed and a cross while open', async () => {
        const page = mount(DropdownView, { attachTo: document.body });
        await flushPromises();
        const trigger = page.get('[data-slot="button"][aria-label="More actions"]');
        expect(trigger.text()).toBe('\u2026');
        expect(trigger.attributes('aria-expanded')).toBe('false');

        (trigger.element as HTMLElement).focus();
        await trigger.trigger('keydown', { key: 'Enter' });
        await flushPromises();
        expect(trigger.text()).toBe('\u00d7');
        expect(trigger.attributes('aria-expanded')).toBe('true');
    });
});
