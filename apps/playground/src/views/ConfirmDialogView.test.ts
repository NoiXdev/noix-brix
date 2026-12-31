import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import ConfirmDialogView from './ConfirmDialogView.vue';

enableAutoUnmount(afterEach);

const button = (text: string): HTMLButtonElement =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === text,
    )!;
const note = () => document.querySelector('[data-slot="confirm-dialog-note"]');

describe('the confirm dialog page', () => {
    it('shows the note block', async () => {
        const page = mount(ConfirmDialogView, { attachTo: document.body });
        await flushPromises();
        expect(page.text()).toContain('A note beside the warning');
    });

    it('opens a dialog with one paragraph in its note, and one with two', async () => {
        mount(ConfirmDialogView, { attachTo: document.body });
        await flushPromises();

        button('End the session').click();
        await flushPromises();
        expect(note()!.querySelectorAll('p')).toHaveLength(1);
        (document.querySelector('[data-testid="confirm-dialog-confirm"]') as HTMLElement).click();
        await flushPromises();
        expect(note()).toBeNull();

        button('Require a second factor').click();
        await flushPromises();
        expect(note()!.querySelectorAll('p')).toHaveLength(2);
    });

    it('opens a dialog whose description names the device in bold', async () => {
        mount(ConfirmDialogView, { attachTo: document.body });
        await flushPromises();

        button('Sign out the tablet').click();
        await flushPromises();
        const strong = document.querySelector('p.text-muted-foreground > strong');
        expect(strong?.textContent).toBe('Front desk tablet');
    });

    it('holds the confirmation until the page knows what goes with the job', async () => {
        mount(ConfirmDialogView, { attachTo: document.body });
        await flushPromises();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        button('Delete a job with orders').click();
        await flushPromises();
        const at = (id: string) => document.querySelector(`[data-testid="confirm-dialog-${id}"]`);
        expect(at('confirm')!.getAttribute('aria-disabled')).toBe('true');
        expect(document.querySelector('[data-slot="confirm-dialog-pending"]')).not.toBeNull();
        vi.advanceTimersByTime(2000);
        vi.useRealTimers();
        await flushPromises();
        expect(at('confirm')!.hasAttribute('aria-disabled')).toBe(false);
        expect(at('warning')!.textContent).toContain('Two parts orders');
    });

    it('lets the shelf count be abandoned while it runs', async () => {
        const page = mount(ConfirmDialogView, { attachTo: document.body });
        await flushPromises();

        button('Count the shelf').click();
        await flushPromises();
        (document.querySelector('[data-testid="confirm-dialog-confirm"]') as HTMLElement).click();
        await flushPromises();
        expect(document.querySelector('[role="progressbar"]')).not.toBeNull();
        (document.querySelector('[data-testid="confirm-dialog-cancel"]') as HTMLElement).click();
        await flushPromises();

        expect(page.text()).toContain('The shelf count was abandoned.');
    });

    it('puts the note after the warning in the measured refused dialog', async () => {
        const page = mount(ConfirmDialogView, { attachTo: document.body });
        await flushPromises();
        const states = page.findComponent(FamilyPage).props('openStates') as OpenState[];
        await states[0]!.open();
        const warning = document.querySelector('[data-testid="confirm-dialog-warning"]')!;
        expect(warning.compareDocumentPosition(note()!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        await states[0]!.close();
    });
});
