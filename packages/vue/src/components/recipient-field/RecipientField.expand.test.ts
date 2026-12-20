import type { Recipient } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import RecipientField from './RecipientField.vue';

const MARA: Recipient = { name: 'Mara Linden', address: 'mara.linden@example.test' };
const TEAM: Recipient = {
    name: 'Workshop team',
    address: 'team@example.test',
    group: { count: 3 },
};
const HANNAH: Recipient = { name: 'Hannah Voss', address: 'hannah.voss@example.test' };
const LENA: Recipient = { name: 'Lena Hartwig', address: 'lena.hartwig@example.test' };
const JONAS: Recipient = { name: 'Jonas Brecht', address: 'jonas.brecht@example.test' };
const MEMBERS = [LENA, JONAS, { ...MARA }];

class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function render(props: Record<string, unknown> = {}) {
    const model = ref<Recipient[]>((props.modelValue as Recipient[]) ?? [MARA, TEAM, HANNAH]);
    const changes: Recipient[][] = [];
    const wrapper = mount(
        defineComponent({
            setup: () => () =>
                h(RecipientField, {
                    ...props,
                    modelValue: model.value,
                    'onUpdate:modelValue': (next: Recipient[]) => {
                        changes.push(next);
                        model.value = next;
                    },
                }),
        }),
        { attachTo: document.body },
    );
    mounted.push(wrapper);
    return { model, changes };
}

const settle = async () => {
    await flushPromises();
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 10));
};
const expand = () =>
    document.querySelector<HTMLButtonElement>('[data-slot="recipient-field-expand"]');
const panel = () => document.querySelector('[data-slot="recipient-field-members"]');
const replace = () => panel()!.querySelector<HTMLButtonElement>('button')!;
const live = () => document.querySelector('[role="status"]')!.textContent;

describe('RecipientField: a group expanded', () => {
    it('draws no expand button without expandGroup', () => {
        render();
        expect(expand()).toBeNull();
    });

    it('draws a named expand button on a group chip only, before its remove button', () => {
        render({ expandGroup: () => MEMBERS });
        const buttons = [...document.querySelectorAll('[data-slot="recipient-field-expand"]')];
        expect(buttons).toHaveLength(1);
        expect(buttons[0]!.getAttribute('aria-label')).toBe('Show the members of Workshop team');
        expect(buttons[0]!.nextElementSibling?.getAttribute('data-slot')).toBe(
            'recipient-field-remove',
        );
    });

    it('shows the members, read only, with the count of those given', async () => {
        render({ expandGroup: () => MEMBERS });
        expand()!.click();
        await settle();
        expect(panel()?.textContent).toContain('Workshop team · members: 3');
        const rows = [...document.querySelectorAll('[data-slot="recipient-field-member"]')];
        expect(rows.map((row) => row.textContent?.replace(/\s+/g, ''))).toEqual([
            'LLenaHartwiglena.hartwig@example.test',
            'JJonasBrechtjonas.brecht@example.test',
            'MMaraLindenmara.linden@example.test',
        ]);
        expect(panel()!.querySelector('[role="option"]')).toBeNull();
    });

    it('waits for a promise, and says when it fails', async () => {
        let fail: (error: Error) => void = () => undefined;
        render({
            expandGroup: () =>
                new Promise<Recipient[]>((_resolve, reject) => {
                    fail = reject;
                }),
        });
        expand()!.click();
        await settle();
        expect(panel()?.textContent).toContain('Loading');
        expect(replace().disabled).toBe(true);
        fail(new Error('down'));
        await settle();
        expect(panel()?.textContent).toContain('The members could not be loaded.');
    });

    it('replaces the group by its members in its place, dropping those already there', async () => {
        const { model, changes } = render({ expandGroup: () => MEMBERS });
        expand()!.click();
        await settle();
        replace().click();
        await settle();
        expect(model.value).toEqual([MARA, LENA, JONAS, HANNAH]);
        expect(changes).toHaveLength(1);
        expect(live()).toBe('Workshop team replaced by recipients: 2');
        expect(panel()).toBeNull();
        expect(document.activeElement?.getAttribute('aria-label')).toBe(
            'Remove Lena Hartwig, lena.hartwig@example.test',
        );
    });

    it('hands the replacement to commit as one change', async () => {
        const commit = vi.fn();
        render({ expandGroup: () => MEMBERS, commit });
        expand()!.click();
        await settle();
        replace().click();
        await settle();
        expect(commit).toHaveBeenCalledWith([MARA, LENA, JONAS, HANNAH], {
            added: [LENA, JONAS],
            removed: [TEAM],
        });
    });

    it('keeps under max, and says how many were not read', async () => {
        const { model } = render({ expandGroup: () => MEMBERS, max: 3 });
        expand()!.click();
        await settle();
        replace().click();
        await settle();
        expect(model.value).toEqual([MARA, LENA, HANNAH]);
        expect(live()).toContain('1 more not read');
    });

    it('offers no replacement on a read-only field', async () => {
        render({ expandGroup: () => MEMBERS, readonly: true });
        expand()!.click();
        await settle();
        expect(panel()).not.toBeNull();
        expect(panel()!.querySelector('button')).toBeNull();
    });

    it('hands focus to the next remove button, not an expand button, after a removal', async () => {
        render({ expandGroup: () => MEMBERS });
        const removes = () => [
            ...document.querySelectorAll<HTMLButtonElement>('[data-slot="recipient-field-remove"]'),
        ];
        removes()[0]!.focus();
        removes()[0]!.click();
        await settle();
        // The group chip is now first: its remove button, not its expand button, takes focus.
        expect(document.activeElement).toBe(removes()[0]);
    });
});

describe('RecipientField: a group replaced outside a group of fields', () => {
    it('says nothing of other fields', async () => {
        const { model } = render({ modelValue: [TEAM], expandGroup: () => [LENA, JONAS] });
        expand()!.click();
        await settle();
        replace().click();
        await settle();
        expect(model.value).toEqual([LENA, JONAS]);
        expect(live()).not.toContain('another field');
    });
});
