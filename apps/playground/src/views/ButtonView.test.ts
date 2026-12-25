import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import ButtonView from './ButtonView.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.useRealTimers());

describe('the button page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ButtonView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('button');
        const text = page.text();
        expect(text).toContain('Disabled and invalid');
        expect(text).toContain('Busy');
        expect(text).toContain('Rendered as something else');
    });

    it('draws the solid destructive variant, beside the wash on a panel, and in a danger dialog', async () => {
        const page = mount(ButtonView, { attachTo: document.body });
        await flushPromises();
        const block = page.get('[data-testid="button-solid"]');
        expect(
            block.findAll('[data-slot="button"][data-variant="destructive-solid"]'),
        ).toHaveLength(5);
        expect(block.get('[data-variant="destructive"]').text()).toBe('Remove parts');
        await block
            .findAll('button')
            .find((button) => button.text() === 'Delete job 1042…')!
            .trigger('click');
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        const dialog = document.querySelector('[role="alertdialog"]')!;
        expect(dialog.textContent).toContain('Delete job 1042?');
        const confirm = Array.from(dialog.querySelectorAll('button')).find(
            (button) => button.textContent?.trim() === 'Delete job',
        )!;
        expect(confirm.getAttribute('data-variant')).toBe('destructive-solid');
        confirm.click();
        await flushPromises();
        expect(block.text()).toContain('Job 1042 was deleted.');
    });

    it('draws the solid destructive ink on the button, the wash under the pointer and a choice', async () => {
        const page = mount(ButtonView, { attachTo: document.body });
        await flushPromises();
        const block = page.get('[data-testid="button-destructive-ink"]');
        expect(block.findAll('button').map((button) => button.text())).toEqual([
            'Cancel',
            'Scrap the frame',
            'Remove part',
        ]);
        expect(block.get('[data-variant="destructive-solid"]').classes()).toContain(
            'text-destructive-foreground',
        );
        expect(block.get('[data-variant="destructive"]').classes()).toContain(
            'hover:text-destructive-foreground',
        );
        const scrap = block
            .findAll('[data-testid="button-solid-choice"] span')
            .find((span) => span.text() === 'Scrap')!;
        expect(scrap.classes()).toEqual(
            expect.arrayContaining(['bg-destructive', 'text-destructive-foreground']),
        );
    });

    it('draws an icon button whose tooltip names it', async () => {
        const page = mount(ButtonView, { attachTo: document.body });
        await flushPromises();
        const button = page.get('[data-testid="button-tooltip"]').element;
        expect(button.hasAttribute('aria-label')).toBe(false);
        const id = button.getAttribute('aria-labelledby')!;
        expect(document.getElementById(id)?.textContent).toBe('Add a part to the job');
    });

    it('busies a pressed button for two seconds, and the disabled one stays both', async () => {
        vi.useFakeTimers();
        const page = mount(ButtonView, { attachTo: document.body });
        await flushPromises();

        const busyRow = page.findAll('form').find((form) => form.text().includes('Send quote'))!;
        const send = busyRow.findAll('button').find((b) => b.text() === 'Send quote')!;
        expect(send.attributes('aria-busy')).toBeUndefined();
        await send.trigger('click');
        expect(send.attributes('aria-busy')).toBe('true');
        expect(send.find('[data-slot="spinner"]').exists()).toBe(true);
        vi.advanceTimersByTime(2000);
        await flushPromises();
        expect(send.attributes('aria-busy')).toBeUndefined();

        const refresh = busyRow.get('button[aria-label="Refresh the bench"]');
        await refresh.trigger('click');
        expect(refresh.attributes('aria-busy')).toBe('true');
        // On an icon button the spinner replaces the glyph, which stays in the DOM.
        expect(refresh.findAll('svg').map((svg) => svg.attributes('data-slot') ?? 'glyph')).toEqual(
            ['spinner', 'glyph'],
        );
        expect(refresh.classes()).toContain('aria-busy:[&>:not([data-slot=spinner])]:sr-only');
        vi.advanceTimersByTime(2000);
        await flushPromises();
        expect(refresh.attributes('aria-busy')).toBeUndefined();

        const both = busyRow.findAll('button').at(-1)!;
        expect(both.attributes('disabled')).toBeDefined();
        expect(both.attributes('aria-busy')).toBe('true');
    });
});
