import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { ConfirmDialog, type ConfirmDialogProps } from '../../index';

installDomShims();

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const element = (props: Partial<ConfirmDialogProps>) => (
    <ConfirmDialog open tone="danger" title="Remove the bench?" {...props} />
);
async function open(props: Partial<ConfirmDialogProps> = {}) {
    const view = render(element(props));
    await settle();
    return view;
}

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const at = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const panel = () => document.querySelector<HTMLElement>('[role="alertdialog"]')!;
const byId = (el: Element, attribute: string) =>
    document.getElementById(el.getAttribute(attribute) ?? '')!;
const described = () => byId(panel(), 'aria-describedby');
const heading = () => byId(panel(), 'aria-labelledby');
const live = () => document.querySelector('[role="status"][aria-live="polite"]');
const bar = () => document.querySelector('[role="progressbar"]')!;

/** `rear_wheel_team`, with a break point after each underscore. */
const broken = (
    <>
        rear_
        <wbr />
        wheel_
        <wbr />
        team
    </>
);

describe('ConfirmDialog with elements', () => {
    it('draws an element subject in the subject box', async () => {
        await open({ subject: broken });
        expect(at('confirm-dialog-subject')!.querySelectorAll('wbr')).toHaveLength(2);
        expect(at('confirm-dialog-subject')!.textContent).toBe('rear_wheel_team');
        expect(at('confirm-dialog-subject')!.className).toContain('font-semibold');
    });

    it('draws an element title as the heading, which names the progress line too', async () => {
        await open({ title: <>Remove {broken}?</>, busy: true, progress: 0.5 });
        expect(heading().querySelectorAll('wbr')).toHaveLength(2);
        expect(heading().textContent).toBe('Remove rear_wheel_team?');
        expect(bar().hasAttribute('aria-label')).toBe(false);
        expect(byId(bar(), 'aria-labelledby').textContent).toBe('Remove rear_wheel_team?');
        expect(described().textContent).toBe('Remove rear_wheel_team?');
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('draws an element warning in the band and reads it in the description', async () => {
        await open({
            description: 'It cannot be undone.',
            warning: (
                <>
                    <b>Two</b> jobs lose their bench.
                </>
            ),
            note: 'Tell the team.',
        });
        expect(at('confirm-dialog-warning')!.querySelector('b')!.textContent).toBe('Two');
        expect(at('confirm-dialog-warning')!.textContent).toBe('Two jobs lose their bench.');
        expect(described().textContent).toBe(
            'It cannot be undone. Two jobs lose their bench. Tell the team.',
        );
    });

    it('reads the children, the warning and the note in that order', async () => {
        await open({
            children: (
                <>
                    <strong>Bench 2</strong> goes.
                </>
            ),
            warning: <b>Two jobs lose it.</b>,
            note: 'Tell the team.',
        });
        expect(described().textContent).toBe('Bench 2 goes. Two jobs lose it. Tell the team.');
    });

    it('reads an element warning alone', async () => {
        await open({ warning: <b>Two jobs lose it.</b> });
        expect(described().textContent).toBe('Two jobs lose it.');
    });

    it('holds an element warning back while pending, then draws and says it once', async () => {
        const warning = <b>Two jobs lose it.</b>;
        const view = await open({ pending: true, warning });
        expect(at('confirm-dialog-warning')).toBeNull();
        expect(document.querySelector('[data-slot="confirm-dialog-pending"]')).not.toBeNull();
        expect(live()!.textContent).toBe('');
        expect(described().textContent).toBe('Checking what this affects…');

        view.rerender(element({ warning }));
        await settle();
        expect(at('confirm-dialog-warning')!.textContent).toBe('Two jobs lose it.');
        expect(live()!.textContent).toBe('Two jobs lose it.');
        expect(described().textContent).toBe('Two jobs lose it.');
    });

    it('counts what draws nothing as absent', async () => {
        await open({ subject: <></>, warning: false });
        expect(at('confirm-dialog-subject')).toBeNull();
        expect(at('confirm-dialog-warning')).toBeNull();
        expect(described().textContent).toBe('Remove the bench?');
    });

    it('draws strings as it did', async () => {
        const words = { subject: 'Bench 2', warning: 'Parts are cancelled.', progress: null };
        const view = await open({ ...words, pending: true });
        view.rerender(element({ ...words, busy: true }));
        await settle();
        expect(heading().innerHTML).toBe('Remove the bench?');
        expect(bar().getAttribute('aria-label')).toBe('Remove the bench?');
        expect(bar().hasAttribute('aria-labelledby')).toBe(false);
        expect(at('confirm-dialog-subject')!.innerHTML).toBe('Bench 2');
        expect(at('confirm-dialog-warning')!.innerHTML).toBe('Parts are cancelled.');
        expect(live()!.innerHTML).toBe('Parts are cancelled.');
        expect(described().innerHTML).toBe('Parts are cancelled.');
    });
});
