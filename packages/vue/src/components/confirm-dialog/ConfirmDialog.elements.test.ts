import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { createCommentVNode, h } from 'vue';
import { ConfirmDialog } from '../../index';

let wrapper: ReturnType<typeof mount>;

async function open(
    props: Record<string, unknown> = {},
    slots: Record<string, () => unknown> = {},
) {
    wrapper = mount(ConfirmDialog, {
        props: { open: true, tone: 'danger', title: 'Remove the bench?', ...props },
        slots: slots as never,
        attachTo: document.body,
    });
    await flushPromises();
}

afterEach(() => {
    wrapper.unmount();
    document.body.innerHTML = '';
});

const at = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const panel = () => document.querySelector<HTMLElement>('[role="alertdialog"]')!;
const byId = (el: Element, attribute: string) =>
    document.getElementById(el.getAttribute(attribute) ?? '')!;
const described = () => byId(panel(), 'aria-describedby');
const heading = () => byId(panel(), 'aria-labelledby');
const live = () => document.querySelector('[role="status"][aria-live="polite"]');

/** `rear_wheel_team`, with a break point after each underscore. */
const broken = () => ['rear_', h('wbr'), 'wheel_', h('wbr'), 'team'];

describe('ConfirmDialog with elements', () => {
    it('draws the subject slot in the subject box, in place of the prop', async () => {
        await open({ subject: 'plain' }, { subject: broken });
        expect(at('confirm-dialog-subject')!.querySelectorAll('wbr')).toHaveLength(2);
        expect(at('confirm-dialog-subject')!.textContent).toBe('rear_wheel_team');
        expect(at('confirm-dialog-subject')!.className).toContain('font-semibold');
    });

    it('draws the title slot as the heading, and keeps the string for the progress line', async () => {
        await open(
            { title: 'Remove rear_wheel_team?', busy: true, progress: 0.5 },
            {
                title: () => ['Remove ', ...broken(), '?'],
            },
        );
        expect(heading().querySelectorAll('wbr')).toHaveLength(2);
        expect(heading().textContent).toBe('Remove rear_wheel_team?');
        expect(document.querySelector('[role="progressbar"]')!.getAttribute('aria-label')).toBe(
            'Remove rear_wheel_team?',
        );
        expect(described().textContent).toBe('Remove rear_wheel_team?');
    });

    it('draws the warning slot in the band and reads it in the description', async () => {
        await open(
            { description: 'It cannot be undone.', warning: 'plain', note: 'Tell the team.' },
            { warning: () => [h('b', 'Two'), ' jobs lose their bench.'] },
        );
        expect(at('confirm-dialog-warning')!.querySelector('b')!.textContent).toBe('Two');
        expect(at('confirm-dialog-warning')!.textContent).toBe('Two jobs lose their bench.');
        expect(described().textContent).toBe(
            'It cannot be undone. Two jobs lose their bench. Tell the team.',
        );
    });

    it('reads the description slot, the warning slot and the note in that order', async () => {
        await open(
            { note: 'Tell the team.' },
            {
                default: () => [h('strong', 'Bench 2'), ' goes.'],
                warning: () => h('b', 'Two jobs lose it.'),
            },
        );
        expect(described().textContent).toBe('Bench 2 goes. Two jobs lose it. Tell the team.');
    });

    it('reads a warning slot alone', async () => {
        await open({}, { warning: () => h('b', 'Two jobs lose it.') });
        expect(described().textContent).toBe('Two jobs lose it.');
    });

    it('holds the warning slot back while pending, then draws and says it once', async () => {
        await open({ pending: true }, { warning: () => h('b', 'Two jobs lose it.') });
        expect(at('confirm-dialog-warning')).toBeNull();
        expect(document.querySelector('[data-slot="confirm-dialog-pending"]')).not.toBeNull();
        expect(live()!.textContent).toBe('');
        expect(described().textContent).toBe('Checking what this affects…');

        await wrapper.setProps({ pending: false });
        await flushPromises();
        expect(at('confirm-dialog-warning')!.textContent).toBe('Two jobs lose it.');
        expect(live()!.textContent).toBe('Two jobs lose it.');
        expect(described().textContent).toBe('Two jobs lose it.');
    });

    it('counts a slot that draws nothing as absent', async () => {
        const nothing = () => createCommentVNode('v-if');
        await open(
            { warning: 'Parts are cancelled.' },
            { title: nothing, subject: nothing, warning: nothing },
        );
        expect(heading().textContent).toBe('Remove the bench?');
        expect(at('confirm-dialog-subject')).toBeNull();
        expect(at('confirm-dialog-warning')!.textContent).toBe('Parts are cancelled.');
        expect(described().textContent).toBe('Parts are cancelled.');
    });

    it('draws strings as it did', async () => {
        await open({ subject: 'Bench 2', warning: 'Parts are cancelled.', pending: true });
        await wrapper.setProps({ pending: false });
        await flushPromises();
        expect(heading().innerHTML).toBe('Remove the bench?');
        expect(at('confirm-dialog-subject')!.innerHTML).toBe('Bench 2');
        expect(at('confirm-dialog-warning')!.innerHTML).toBe('Parts are cancelled.');
        expect(live()!.innerHTML).toBe('Parts are cancelled.');
        expect(described().innerHTML).toBe('Parts are cancelled.');
    });
});
