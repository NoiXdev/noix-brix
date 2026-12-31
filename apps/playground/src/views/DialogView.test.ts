import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { DIALOG_EDGES } from '@noix-dev/brix-vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import DialogView from './DialogView.vue';

enableAutoUnmount(afterEach);

describe('the dialog page', () => {
    it('opens the job move as a sheet', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();
        const open = (text: string) => page.findAll('button').find((b) => b.text() === text)!;

        await open('Move job #1042').trigger('click');
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        const sheet = document.querySelector<HTMLElement>('[role="dialog"]')!;
        expect(sheet.className).toContain('max-h-[85dvh]');
        expect(sheet.textContent).toContain('Waiting shelf');
    });

    // Fails if: the page's dialog stops naming its button, or the dialog stops reading it.
    it('starts the focus of the scrap dialog on Keep it', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();
        await page
            .findAll('button')
            .find((b) => b.text() === 'Scrap a wheel')!
            .trigger('click');
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(document.activeElement?.textContent?.trim()).toBe('Keep it');
    });

    it('shows the bare surface section with its trigger', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();

        expect(page.text()).toContain('The bare surface');
        expect(page.findAll('button').some((b) => b.text() === 'Open the bare surface')).toBe(true);
    });

    it('opens the bare surface with its own close button and no heading row', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();
        expect(document.querySelector('[data-testid="dialog-surface-measured"]')).toBeNull();

        await page
            .findAll('button')
            .find((b) => b.text() === 'Open the bare surface')!
            .trigger('click');
        await flushPromises();

        const surface = document.querySelector<HTMLElement>(
            '[data-testid="dialog-surface-measured"]',
        );
        expect(surface?.getAttribute('role')).toBe('dialog');
        expect(surface?.textContent).toContain('Close');
        expect(surface?.querySelector('[data-testid="dialog-close"]')).toBeNull();
    });

    it('has one opener per step, labelled with the step name', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();

        const labels = ['sm', 'md', 'lg', 'wide', 'xl', 'full'].map((step) =>
            page.find(`[data-testid="dialog-size-open-${step}"]`).text(),
        );
        expect(labels).toEqual(['sm', 'md', 'lg', 'wide', 'xl', 'full']);
        expect(page.findAll('[data-testid^="dialog-size-open-"]')).toHaveLength(6);
    });

    it('opens a step at its own width and no other', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();
        expect(document.querySelector('[data-testid="dialog-size-measured"]')).toBeNull();

        await page.find('[data-testid="dialog-size-open-xl"]').trigger('click');
        await flushPromises();

        const tokens = document
            .querySelector<HTMLElement>('[data-testid="dialog-size-measured"]')!
            .className.split(/\s+/);
        expect(tokens).toContain('max-w-5xl');
        expect(tokens).not.toContain('max-w-2xl');
        expect(tokens).not.toContain('max-w-[calc(100vw-2rem)]');
    });

    const EDGE_ID = 'dialog-edge-measured';
    const panel = (): HTMLElement | null =>
        document.querySelector<HTMLElement>(`[data-testid="${EDGE_ID}"]`);
    const tokensOf = (el: HTMLElement | null): string[] =>
        (el?.className ?? '').split(/\s+/).filter(Boolean);

    // Reddened by dropping an opener, renaming a position, or adding a sixth.
    it('has one opener for the centred dialog and one for each edge', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();

        const labels = page
            .findAll('[data-testid^="dialog-edge-open-"]')
            .map((b) => [b.attributes('data-testid'), b.text()]);
        expect(labels).toEqual([
            ['dialog-edge-open-centred', 'Centred'],
            ['dialog-edge-open-end', 'Slide-over'],
            ['dialog-edge-open-start', 'Leading edge'],
            ['dialog-edge-open-top', 'Top'],
            ['dialog-edge-open-bottom', 'Bottom'],
        ]);
    });

    // Reddened by an opener that sets a different edge from its label, by the edge not reaching
    // `Dialog` (every position drawn centred), or by a position that leaves the previous one's
    // inset behind. Each position is compared with the map's own inset and with the others'.
    it.each([
        ['centred', 'left-1/2'],
        ['end', 'end-0'],
        ['start', 'start-0'],
        ['top', 'top-0'],
        ['bottom', 'bottom-0'],
    ] as const)('draws the one dialog at %s', async (position, inset) => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();
        expect(panel()).toBeNull();

        await page.find(`[data-testid="dialog-edge-open-${position}"]`).trigger('click');
        await flushPromises();

        const tokens = tokensOf(panel());
        expect(tokens).toContain(inset);
        const others = ['left-1/2', 'end-0', 'start-0', 'top-0', 'bottom-0'].filter(
            (t) => t !== inset,
        );
        expect(tokens.filter((t) => others.includes(t))).toEqual([]);
        if (position !== 'centred') {
            const edge = position as keyof typeof DIALOG_EDGES;
            expect(DIALOG_EDGES[edge].split(/\s+/).filter((t) => !tokens.includes(t))).toEqual([]);
        }
        expect(document.querySelectorAll(`[data-testid="${EDGE_ID}"]`)).toHaveLength(1);
    });

    // Reddened by a position that draws its own title, body or footer instead of the shared one:
    // the reader would be looking at four dialogs, not one in four places.
    it('keeps the same title, body and footer in every position', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();

        const seen: string[] = [];
        for (const position of ['centred', 'end', 'start', 'top', 'bottom']) {
            await page.find(`[data-testid="dialog-edge-open-${position}"]`).trigger('click');
            await flushPromises();
            const el = panel()!;
            expect(el.querySelector('[data-testid="dialog-close"]')).not.toBeNull();
            expect(el.querySelector('[data-testid="dialog-footer"]')).not.toBeNull();
            seen.push(el.textContent ?? '');
            (el.querySelector('[data-testid="dialog-close"]') as HTMLElement).click();
            await flushPromises();
        }
        expect(new Set(seen).size).toBe(1);
    });

    // Reddened by the state not being declared, by its `open()` returning before the panel is
    // mounted (the lookup would then throw), or by its `close()` leaving the panel up.
    it('declares the slide-over as an open state the contrast walk can drive', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();
        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        const state = states.find((s) => s.name === 'the slide-over open');
        expect(state).toBeDefined();

        await state!.open();
        expect(tokensOf(panel())).toContain('end-0');
        await state!.close();
        expect(panel()).toBeNull();
    });

    // Reddened by deleting the in-panel switch, wiring a button to another position, a switch that
    // closes and reopens the panel (the element would be replaced) or one that leaves the old
    // inset behind, or `aria-checked` not following the position.
    it('switches the open panel to another position without closing it', async () => {
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();
        await page.find('[data-testid="dialog-edge-open-end"]').trigger('click');
        await flushPromises();
        const before = panel()!;
        expect(tokensOf(before)).toContain('end-0');
        const checked = (id: string): string | null =>
            document
                .querySelector(`[data-testid="dialog-edge-switch-${id}"]`)!
                .getAttribute('aria-checked');
        expect(checked('end')).toBe('true');
        expect(
            document.querySelector('[data-testid="dialog-edge-measured"] [role="radiogroup"]'),
        ).not.toBeNull();

        (document.querySelector('[data-testid="dialog-edge-switch-top"]') as HTMLElement).click();
        await flushPromises();

        expect(panel()).toBe(before);
        expect(tokensOf(panel())).toContain('top-0');
        expect(tokensOf(panel())).not.toContain('end-0');
        expect(checked('top')).toBe('true');
        expect(checked('end')).toBe('false');
    });

    // Reddened by the page passing its `size` to a top or bottom sheet again (`widthStep` returning
    // 'sm' for every position): the surface would warn that the step has no effect.
    it('passes no size step to a top or bottom sheet, so the surface has nothing to warn about', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const page = mount(DialogView, { attachTo: document.body });
        await flushPromises();
        for (const position of ['top', 'bottom', 'end']) {
            await page.find(`[data-testid="dialog-edge-open-${position}"]`).trigger('click');
            await flushPromises();
        }
        expect(warn.mock.calls.filter((a) => String(a[0]).includes('`size`'))).toEqual([]);
        warn.mockRestore();
    });
});
