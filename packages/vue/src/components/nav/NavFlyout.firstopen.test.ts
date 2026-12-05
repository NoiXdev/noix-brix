import { DOMWrapper, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref } from 'vue';
import { NAV_FLYOUT_OPEN_DELAY } from './navChain';
import NavGroup from './NavGroup.vue';
import NavItem from './NavItem.vue';
import { NAV_COLLAPSED } from './navRegistry';

/**
 * THE FIRST OPEN OF A FILE, AND THAT IS WHY THIS IS A FILE OF ITS OWN. `HoverCardContentImpl` is
 * an async component, so whether its `onMounted` — which writes `tabindex="-1"` on every tabbable
 * node — has already run when the flyout's panel element arrives depends on whether that module
 * is still being imported. Vitest isolates the module registry per FILE, so the first panel a
 * file opens meets the import uncached, and nothing in this file opens one before it does. In
 * `NavFlyout.test.ts` the same case runs after earlier cases in that file have imported the
 * module, so there it only ever meets the cached order.
 *
 * Measured, alone: the engine writes the attribute between the panel element's arrival and the
 * first tick. In a file with the import cached it writes synchronously at mount instead. The pass
 * that strips it runs on `nextTick`, after both, so a suite with only the cached order cannot see
 * a pass that ran too early; this one can.
 *
 * Keep this file to ONE case that opens a panel, and keep that case first: a second one would
 * meet the cached order again and could not say which order it was testing.
 */

const PANEL = '[data-slot="nav-flyout"]';
const TRIGGER = '[data-slot="nav-group-trigger"]';
const ITEM = '[data-slot="nav-item"]';

const Rail = defineComponent({
    components: { NavGroup, NavItem },
    template: `<NavGroup label="Catalog">
        <template #icon><svg /></template>
        <NavItem to="/manufacturers">Manufacturers</NavItem>
        <NavGroup label="Assemblies">
            <template #icon><svg /></template>
            <NavItem to="/wheels">Wheels</NavItem>
        </NavGroup>
    </NavGroup>`,
});

let wrapper: VueWrapper | undefined;

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('NavFlyout, the first open of a file', () => {
    // Fails if: the strip runs before the engine's write. With the module uncached the engine
    // writes `tabindex="-1"` after the panel element arrives, so only a pass after a tick takes it
    // off. The control is the rows' own existence: a probe over zero rows passes for
    // every input.
    it('leaves the panel’s rows in the tab order when the engine arrives after them', async () => {
        wrapper = mount(Rail, {
            attachTo: document.body,
            global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } },
        });
        wrapper.get(TRIGGER).element.dispatchEvent(new PointerEvent('pointerenter'));
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY);
        await vi.advanceTimersByTimeAsync(0);
        await vi.advanceTimersByTimeAsync(0);

        const panel = new DOMWrapper(document.querySelector(PANEL)!);
        const rows = [
            ...panel.element.querySelectorAll<HTMLElement>(
                `:scope > ${ITEM}, :scope > [data-slot="nav-group"] > ${TRIGGER}`,
            ),
        ];
        expect(rows.map((row) => row.textContent?.trim())).toEqual(['Manufacturers', 'Assemblies']);
        for (const row of rows) {
            expect(row.getAttribute('tabindex'), row.textContent ?? '').toBeNull();
        }
    });
});
