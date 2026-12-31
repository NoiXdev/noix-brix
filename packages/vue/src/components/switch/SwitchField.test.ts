import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import SwitchField from './SwitchField.vue';
import {
    SWITCH_FIELD_CONTROL_END,
    SWITCH_FIELD_DESCRIPTION_END,
    SWITCH_FIELD_LABEL_END,
    SWITCH_FIELD_REASON,
    SWITCH_FIELD_REASON_END,
    SWITCH_FIELD_ROW_END,
} from './switchClasses';

const control = (wrapper: VueWrapper) => wrapper.get('[role="switch"]');

/** The name a `<label for>` gives the switch, read as assistive technology would. */
function nameOf(wrapper: VueWrapper): string {
    const id = control(wrapper).attributes('id');
    return wrapper.find(`label[for="${id}"]`).text();
}

/** The text the ids in `aria-describedby` name, in order. */
function descriptionOf(wrapper: VueWrapper): string {
    const ids = (control(wrapper).attributes('aria-describedby') ?? '').split(/\s+/);
    return ids
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .filter(Boolean)
        .join(' ');
}

function mountField(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    return mount(SwitchField, {
        props: { label: 'Text the customer', ...props },
        attrs,
        attachTo: document.body,
    });
}

describe('SwitchField', () => {
    it('names the switch by its label', () => {
        const wrapper = mountField();
        expect(nameOf(wrapper)).toBe('Text the customer');
        wrapper.unmount();
    });

    it('describes the switch with the description', () => {
        const wrapper = mountField({ description: 'Sent once, when the job is marked done.' });
        expect(descriptionOf(wrapper)).toBe('Sent once, when the job is marked done.');
        wrapper.unmount();
    });

    it("joins a consumer's aria-describedby", () => {
        const hint = document.createElement('p');
        hint.id = 'sms-cost';
        hint.textContent = 'Each text costs the workshop.';
        document.body.append(hint);
        const wrapper = mountField(
            { description: 'Sent once, when the job is marked done.' },
            { 'aria-describedby': 'sms-cost' },
        );
        expect(control(wrapper).attributes('aria-describedby')!.split(' ')[0]).toBe('sms-cost');
        expect(descriptionOf(wrapper)).toBe(
            'Each text costs the workshop. Sent once, when the job is marked done.',
        );
        wrapper.unmount();
        hint.remove();
    });

    it('toggles from the label', async () => {
        const wrapper = mountField({ modelValue: false });
        await wrapper.get('label').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
        wrapper.unmount();
    });

    it('toggles from the description', async () => {
        const wrapper = mountField({ modelValue: false, description: 'Sent once.' });
        await wrapper.get('[data-slot="switch-field-description"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
        wrapper.unmount();
    });

    describe('the room beside short words', () => {
        const rect = (left: number, top: number, width: number, height: number) =>
            ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
        /** jsdom lays nothing out: a 700px row, its 20px switch and a 40px label at its start. */
        const layOut = (row: Element, rtl = false) => {
            const place = (part: Element, left: number, width: number) => {
                const start = rtl ? 700 - left - width : left;
                part.getBoundingClientRect = () => rect(start, 10, width, 20);
            };
            place(row.querySelector('[role="switch"]')!, 0, 20);
            place(row.querySelector('label')!, 30, 40);
        };
        const press = (row: Element, clientX: number, clientY = 20) => {
            row.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }));
        };

        it('does nothing beside the label or below it, in either direction', () => {
            for (const rtl of [false, true]) {
                const wrapper = mountField({
                    side: 'start',
                    label: 'Short',
                    description: 'Sends an email when the job is done.',
                });
                const row = wrapper.get('[data-slot="switch-field"]').element;
                layOut(row, rtl);
                const x = (left: number) => (rtl ? 700 - left : left);
                press(row, x(400));
                press(row, x(400), 38);
                press(row, x(50), 38);
                expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(0);
                // The gap between the switch and the label is theirs.
                press(row, x(25));
                expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(1);
                wrapper.unmount();
            }
        });

        it('keeps the row over and under a label that stands alone', () => {
            const wrapper = mountField({ side: 'start', label: 'Short' });
            const row = wrapper.get('[data-slot="switch-field"]').element;
            layOut(row);
            press(row, 50, 2);
            press(row, 5, 38);
            expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(2);
            press(row, 400, 2);
            expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(2);
            wrapper.unmount();
        });

        it('keeps the whole settings row', () => {
            const wrapper = mountField({ label: 'Short', description: 'Sends an email.' });
            const row = wrapper.get('[data-slot="switch-field"]').element;
            layOut(row);
            press(row, 400);
            press(row, 400, 38);
            expect(wrapper.emitted('update:modelValue') ?? []).toHaveLength(2);
            wrapper.unmount();
        });
    });

    it('does not toggle when a press ends a text selection in the description', async () => {
        const wrapper = mountField({ modelValue: false, description: 'Sent once.' });
        const selection = vi
            .spyOn(window, 'getSelection')
            .mockReturnValue({ toString: () => 'Sent' } as Selection);
        try {
            await wrapper.get('[data-slot="switch-field-description"]').trigger('click');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        } finally {
            selection.mockRestore();
        }
        wrapper.unmount();
    });

    it('does not toggle twice from the switch', async () => {
        const wrapper = mountField({ modelValue: false, description: 'Sent once.' });
        await control(wrapper).trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
        wrapper.unmount();
    });

    it('does nothing when disabled', async () => {
        const wrapper = mountField({
            modelValue: false,
            disabled: true,
            description: 'Sent once.',
        });
        await wrapper.get('label').trigger('click');
        await wrapper.get('[data-slot="switch-field-description"]').trigger('click');
        await control(wrapper).trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.get('label').classes()).toEqual(
            expect.arrayContaining(['opacity-50', 'cursor-not-allowed']),
        );
        wrapper.unmount();
    });

    it('keeps its own value when uncontrolled', async () => {
        const wrapper = mountField();
        expect(control(wrapper).attributes('aria-checked')).toBe('false');
        await wrapper.get('label').trigger('click');
        await flushPromises();
        expect(control(wrapper).attributes('aria-checked')).toBe('true');
        wrapper.unmount();
    });

    it('lands the id on the switch', () => {
        const wrapper = mountField({ id: 'notify-done' }, { 'data-testid': 'notify' });
        expect(control(wrapper).attributes('id')).toBe('notify-done');
        expect(control(wrapper).attributes('data-testid')).toBe('notify');
        expect(wrapper.get('label').attributes('for')).toBe('notify-done');
        wrapper.unmount();
    });

    it('merges a consumer class on the row', () => {
        const wrapper = mountField({ class: 'max-w-sm' }, { style: 'margin-top: 4px' });
        const row = wrapper.get('[data-slot="switch-field"]');
        expect(row.classes()).toEqual(expect.arrayContaining(['grid', 'max-w-sm']));
        expect(row.attributes('style')).toContain('margin-top');
        expect(control(wrapper).classes()).not.toContain('max-w-sm');
        wrapper.unmount();
    });

    it('sets the small switch on the label line', () => {
        const small = mountField({ size: 'sm' });
        expect(control(small).classes()).toContain('mt-0.5');
        small.unmount();
        const regular = mountField();
        expect(control(regular).classes()).not.toContain('mt-0.5');
        regular.unmount();
    });

    describe('the settings row, a disabled reason and no visible label', () => {
        it('keeps the leading row with side start', () => {
            // Pinned from the base revision: `side="start"` draws what the row drew before this
            // change, with one attribute added, the row's `data-side`, and the label and the
            // description only as wide as their words.
            const wrapper = mountField({
                id: 'sms',
                side: 'start',
                description: 'Sent once, when the job is marked done.',
            });
            const row = wrapper.get('[data-slot="switch-field"]');
            expect(row.attributes('data-side')).toBe('start');
            const html = row.element.outerHTML
                .replace(' data-side="start"', '')
                .replace(/id="[^"]*" data-slot="switch-field-description"/, 'data-slot="d"')
                .replace(/aria-describedby="[^"]*"/, 'aria-describedby="d"')
                // The label's id and the switch's reference to it, which name the switch by the
                // label's current words (#240), are not compared.
                .replace(/ aria-labelledby="[^"]*"/, '')
                .replace(/<label id="[^"]*" /, '<label ')
                // An empty `v-if` placeholder comment draws nothing and is not compared.
                .replaceAll('<!--v-if-->', '');
            expect(html).toBe(BASE_START);
            wrapper.unmount();
        });

        it('defaults to the settings row', () => {
            const wrapper = mountField({ description: 'Sent once.' });
            const row = wrapper.get('[data-slot="switch-field"]');
            expect(row.attributes('data-side')).toBe('end');
            expect(row.classes()).toEqual([...SWITCH_FIELD_ROW_END.split(' '), 'cursor-pointer']);
            wrapper.unmount();
        });

        it('draws the settings row with side end', () => {
            const wrapper = mountField({ side: 'end', description: 'Sent once.' });
            const row = wrapper.get('[data-slot="switch-field"]');
            expect(row.classes()).toEqual([...SWITCH_FIELD_ROW_END.split(' '), 'cursor-pointer']);
            expect(row.element.lastElementChild).toBe(control(wrapper).element);
            expect(control(wrapper).classes()).toEqual(
                expect.arrayContaining(SWITCH_FIELD_CONTROL_END.split(' ')),
            );
            expect(wrapper.get('label').classes()).toEqual(SWITCH_FIELD_LABEL_END.split(' '));
            expect(wrapper.get('[data-slot="switch-field-description"]').classes()).toEqual(
                SWITCH_FIELD_DESCRIPTION_END.split(' '),
            );
            expect(nameOf(wrapper)).toBe('Text the customer');
            wrapper.unmount();
        });

        it('ignores presses with a reason', async () => {
            const wrapper = mountField({
                label: 'Add the safety check to every job',
                disabledReason: 'Always on for warranty jobs.',
                modelValue: true,
            });
            const sw = control(wrapper);
            expect(sw.attributes('aria-disabled')).toBe('true');
            expect(sw.attributes('disabled')).toBeUndefined();
            await sw.trigger('click');
            await wrapper.get('label').trigger('click');
            await wrapper.get('[data-slot="switch-field"]').trigger('click');
            await sw.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(sw.attributes('aria-checked')).toBe('true');
            expect(descriptionOf(wrapper)).toBe('Always on for warranty jobs.');
            wrapper.unmount();
        });

        it('posts nothing when disabled with a reason, as a disabled one, and keeps the rest', async () => {
            const posted = async (props: Record<string, unknown>) => {
                const form = document.createElement('form');
                document.body.append(form);
                const wrapper = mount(SwitchField, {
                    props: { label: 'Text the customer', modelValue: true, ...props },
                    attrs: { name: 'reminder' },
                    attachTo: form,
                });
                await flushPromises();
                const value = new FormData(form).get('reminder');
                const sw = control(wrapper);
                const state = {
                    value,
                    focusable: sw.attributes('disabled') === undefined,
                    described: descriptionOf(wrapper),
                };
                wrapper.unmount();
                form.remove();
                return state;
            };
            const reason = 'Always on for warranty jobs.';
            expect(await posted({ disabled: true, disabledReason: reason })).toEqual({
                value: null,
                focusable: true,
                described: reason,
            });
            expect((await posted({ disabledReason: reason })).value).toBe('on');
            expect((await posted({ disabled: true })).value).toBeNull();
            expect((await posted({})).value).toBe('on');
        });

        it('keeps its own value unchanged with a reason when uncontrolled', async () => {
            const wrapper = mountField({ disabledReason: 'Always on for warranty jobs.' });
            await control(wrapper).trigger('click');
            await flushPromises();
            expect(control(wrapper).attributes('aria-checked')).toBe('false');
            wrapper.unmount();
        });

        it('fades the label and the switch, not the reason', () => {
            const wrapper = mountField({
                description: 'Sent once.',
                disabledReason: 'Always on for warranty jobs.',
            });
            expect(wrapper.get('label').classes()).toContain('opacity-50');
            // The fade is on the track's colour and the thumb, never on the button that draws
            // the focus ring, so a keyboard user lands on a ring at full strength.
            expect(control(wrapper).classes()).not.toContain('opacity-50');
            expect(control(wrapper).classes()).toEqual(
                expect.arrayContaining([
                    'bg-muted-foreground/50',
                    'data-[state=checked]:bg-primary/50',
                    '*:opacity-50',
                    'focus-visible:ring-2',
                    'focus-visible:ring-ring',
                ]),
            );
            expect(control(wrapper).classes()).not.toContain('bg-muted-foreground');
            const reason = wrapper.get('[data-slot="switch-field-reason"]');
            expect(reason.classes()).toEqual(SWITCH_FIELD_REASON_END.split(' '));
            expect(reason.classes()).not.toContain('opacity-50');
            expect(wrapper.get('[data-slot="switch-field-description"]').classes()).not.toContain(
                'opacity-50',
            );
            // After the description, in reading order and in the description.
            expect(descriptionOf(wrapper)).toBe('Sent once. Always on for warranty jobs.');
            wrapper.unmount();
            const start = mountField({ side: 'start', disabledReason: 'Always on.' });
            expect(start.get('[data-slot="switch-field-reason"]').classes()).toEqual(
                SWITCH_FIELD_REASON.split(' '),
            );
            start.unmount();
        });

        it('draws no label with aria-label', async () => {
            const wrapper = mountField(
                { label: undefined, modelValue: false },
                { 'aria-label': 'Put rush jobs first' },
            );
            expect(wrapper.find('label').exists()).toBe(false);
            expect(control(wrapper).attributes('aria-label')).toBe('Put rush jobs first');
            await wrapper.get('[data-slot="switch-field"]').trigger('click');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            await control(wrapper).trigger('click');
            expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
            wrapper.unmount();
        });

        it('draws a label-less row as a bare switch', () => {
            const wrapper = mountField(
                { label: undefined, modelValue: true },
                { 'aria-label': 'Put rush jobs first' },
            );
            const row = wrapper.get('[data-slot="switch-field"]');
            expect(row.classes()).toEqual(['inline-flex']);
            expect(
                control(wrapper)
                    .classes()
                    .filter((c) => c.startsWith('col-')),
            ).toEqual([]);
            expect(
                control(wrapper)
                    .classes()
                    .filter((c) => c.startsWith('row-')),
            ).toEqual([]);
            wrapper.unmount();
            const described = mountField(
                { label: undefined, description: 'Rush jobs go first.' },
                { 'aria-label': 'Put rush jobs first' },
            );
            expect(described.get('[data-slot="switch-field"]').classes()).toEqual(
                SWITCH_FIELD_ROW_END.split(' '),
            );
            described.unmount();
        });

        it('lets a reason win over disabled: focusable, inert, described', async () => {
            const wrapper = mountField({
                disabled: true,
                disabledReason: 'Always on for warranty jobs.',
                modelValue: true,
            });
            const sw = control(wrapper);
            expect(sw.attributes('disabled')).toBeUndefined();
            expect(sw.attributes('aria-disabled')).toBe('true');
            (sw.element as HTMLButtonElement).focus();
            expect(document.activeElement).toBe(sw.element);
            await sw.trigger('keydown', { key: ' ' });
            await sw.trigger('keydown', { key: 'Enter' });
            await sw.trigger('click');
            await wrapper.get('label').trigger('click');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(sw.attributes('aria-checked')).toBe('true');
            expect(descriptionOf(wrapper)).toBe('Always on for warranty jobs.');
            expect(sw.classes()).not.toContain('opacity-50');
            wrapper.unmount();
            const plain = mountField({ disabled: true });
            expect(control(plain).attributes('disabled')).toBeDefined();
            plain.unmount();
        });

        it('draws the settings row with the pointer, and a disabled one without', () => {
            const row = (props: Record<string, unknown>) => {
                const wrapper = mountField(props);
                const classes = wrapper.get('[data-slot="switch-field"]').classes();
                wrapper.unmount();
                return classes;
            };
            expect(row({})).toContain('cursor-pointer');
            expect(row({ disabled: true })).toContain('cursor-not-allowed');
            expect(row({ disabledReason: 'Always on.' })).toContain('cursor-not-allowed');
            expect(row({ disabled: true })).not.toContain('cursor-pointer');
        });

        it('warns without a name', () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const wrapper = mountField({ label: undefined });
            expect(error).toHaveBeenCalledTimes(1);
            expect(String(error.mock.calls[0]?.[0])).toContain('no name');
            wrapper.unmount();
            const named = mountField({ label: undefined }, { 'aria-labelledby': 'elsewhere' });
            expect(error).toHaveBeenCalledTimes(1);
            named.unmount();
            error.mockRestore();
        });

        it('warns when label and aria-label meet', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mountField({}, { 'aria-label': 'Text them' });
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('exclusive');
            wrapper.unmount();
            warn.mockRestore();
        });

        it('draws no hover fill', () => {
            for (const side of ['start', 'end'] as const) {
                const wrapper = mountField({ side, description: 'Sent once.' });
                const row = wrapper.get('[data-slot="switch-field"]');
                expect(row.classes().filter((c) => c.startsWith('hover:'))).toEqual([]);
                wrapper.unmount();
            }
        });
    });
});

/**
 * The base revision's row, recorded before this change, with the description's generated id
 * normalised (and, there, the fallthrough of the then unknown `side` attribute removed).
 * The two `data-slot` values on the switch and its thumb were added on main since that revision.
 */
const BASE_START =
    '<div data-slot="switch-field" class="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2.5 gap-y-px text-start text-[13.5px]"><button id="sms" role="switch" type="button" aria-checked="false" aria-required="false" data-state="unchecked" data-slot="switch" class="relative inline-flex shrink-0 cursor-pointer items-center rounded-full bg-muted-foreground transition-colors data-[state=checked]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 h-5 w-9" aria-describedby="d" value="on"><span data-state="unchecked" data-slot="switch-thumb" class="pointer-events-none block rounded-full bg-background shadow transition-transform translate-x-0.5 data-[state=checked]:bg-primary-foreground h-4 w-4 data-[state=checked]:translate-x-4.5"></span></button><label for="sms" class="justify-self-start cursor-pointer font-medium leading-5 text-foreground">Text the customer</label><p data-slot="d" class="col-start-2 justify-self-start text-[12.5px] text-muted-foreground">Sent once, when the job is marked done.</p></div>';

/**
 * The accessible name in the order a browser computes it: `aria-labelledby`, then `aria-label`,
 * then a `<label for>`.
 */
function accessibleName(wrapper: VueWrapper): string {
    const button = control(wrapper).element as HTMLButtonElement;
    const ids = button.getAttribute('aria-labelledby');
    if (ids) {
        return ids
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
            .join(' ');
    }
    const label = button.getAttribute('aria-label');
    if (label) return label;
    return document.querySelector(`label[for="${button.id}"]`)?.textContent?.trim() ?? '';
}

describe('SwitchField name', () => {
    // jsdom draws no layout and so has no `innerText`; the switch library reads it to copy the
    // label into `aria-label`. Given it here, the copy happens as it does in a browser.
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText');
    beforeAll(() => {
        Object.defineProperty(HTMLElement.prototype, 'innerText', {
            configurable: true,
            get(this: HTMLElement) {
                return this.textContent ?? '';
            },
        });
    });
    afterAll(() => {
        if (original) Object.defineProperty(HTMLElement.prototype, 'innerText', original);
        else delete (HTMLElement.prototype as { innerText?: string }).innerText;
    });

    it('is named by the label it draws now, after the label changes', async () => {
        const wrapper = mountField({ label: 'Text the customer' });
        await flushPromises();
        expect(accessibleName(wrapper)).toBe('Text the customer');
        await wrapper.setProps({ label: 'Text the customer when the bike is ready' });
        await flushPromises();
        expect(accessibleName(wrapper)).toBe('Text the customer when the bike is ready');
        wrapper.unmount();
    });

    it("keeps a consumer's aria-labelledby, which names the switch", async () => {
        const outside = document.createElement('span');
        outside.id = 'workshop-notify';
        outside.textContent = 'Notify';
        document.body.append(outside);
        const wrapper = mountField(
            { label: 'Text the customer' },
            { 'aria-labelledby': 'workshop-notify' },
        );
        await flushPromises();
        expect(control(wrapper).attributes('aria-labelledby')).toBe('workshop-notify');
        expect(accessibleName(wrapper)).toBe('Notify');
        wrapper.unmount();
        outside.remove();
    });

    it('treats an empty aria-labelledby as not given', async () => {
        const wrapper = mountField({ label: 'Text the customer' }, { 'aria-labelledby': '' });
        await flushPromises();
        await wrapper.setProps({ label: 'Text the customer when the bike is ready' });
        await flushPromises();
        expect(accessibleName(wrapper)).toBe('Text the customer when the bike is ready');
        wrapper.unmount();
    });

    it('is named by the label alone beside a description and a reason', async () => {
        const wrapper = mountField({
            label: 'Text the customer',
            description: 'A message when the repair is done',
            disabledReason: 'No phone number on file',
        });
        await flushPromises();
        expect(accessibleName(wrapper)).toBe('Text the customer');
        const described = (control(wrapper).attributes('aria-describedby') ?? '')
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent?.trim());
        expect(described).toEqual(['A message when the repair is done', 'No phone number on file']);
        wrapper.unmount();
    });

    it("is named by a consumer's aria-label given beside the label", async () => {
        // The two are exclusive and a development build warns; the consumer's name wins, as the
        // browser ranks it and as on the React twin, so no reference to the label is written.
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountField({ label: 'Text the customer' }, { 'aria-label': 'Notify' });
        await flushPromises();
        expect(control(wrapper).attributes('aria-labelledby')).toBeUndefined();
        expect(accessibleName(wrapper)).toBe('Notify');
        wrapper.unmount();
        warn.mockRestore();
    });

    it('points at nothing without a label', async () => {
        const wrapper = mountField({ label: undefined }, { 'aria-label': 'Text the customer' });
        await flushPromises();
        expect(control(wrapper).attributes('aria-labelledby')).toBeUndefined();
        expect(accessibleName(wrapper)).toBe('Text the customer');
        wrapper.unmount();
    });
});

describe('SwitchField link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof SwitchField>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
