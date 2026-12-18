import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RichEditor } from './RichEditor';
import { RichEditorFieldMenu } from './RichEditorFieldMenu';
import { groupMergeFields } from './fieldMenu';
import type { RichEditorMergeFields } from './presets';

/** The merge-field preset's toolbar menu, through the editor that draws it. The Vue suite's cases. */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    return () => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    };
});

afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

const FIELDS = [
    { token: 'first_name', label: 'First name', group: 'Customer' },
    { token: 'last_name', label: 'Last name', group: 'Customer' },
    { token: 'job_number', label: 'Job number', group: 'Job' },
    { token: 'bike', label: 'Bike', group: 'Job' },
    { token: 'total', label: 'Total', group: 'Job' },
    { token: 'workshop_name', label: 'Workshop name', group: 'Workshop' },
] as const;

type Props = Partial<Parameters<typeof RichEditor>[0]>;

async function mountEditor(
    props: Props = {},
    mergeFields: RichEditorMergeFields = { fields: FIELDS, trigger: false },
) {
    const handle: { current: { editor: Editor | null } | null } = { current: null };
    const draw = (fields: RichEditorMergeFields) => (
        <RichEditor
            ref={handle as never}
            defaultValue="<p>Pay:</p>"
            mergeFields={fields}
            {...props}
        />
    );
    const view = render(draw(mergeFields));
    for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
        await settle();
    }
    await settle();
    return {
        ...view,
        editor: handle.current!.editor!,
        redraw: (fields: RichEditorMergeFields) => view.rerender(draw(fields)),
    };
}

const trigger = () =>
    document.body.querySelector<HTMLButtonElement>('[data-testid="rich-editor-fields"]');

async function openMenu() {
    fireEvent.pointerDown(trigger()!, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

const menu = () =>
    document.body.querySelector<HTMLElement>('[data-testid="rich-editor-fields-menu"]');
const rows = () => [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const row = (label: string) => rows().find((item) => item.textContent?.startsWith(label));

describe('RichEditorFieldMenu', () => {
    it('is the component the toolbar draws the menu with', () => {
        expect(RichEditorFieldMenu).toBeTruthy();
    });

    it('groups the fields: the loose ones first, then each group in order of its first field', () => {
        const groups = groupMergeFields([
            { token: 'a', label: 'A', group: 'Job' },
            { token: 'b', label: 'B' },
            { token: 'c', label: 'C', group: 'Customer' },
            { token: 'd', label: 'D', group: 'Job' },
        ]);
        expect(groups.map((group) => [group.name, group.fields.map((f) => f.token)])).toEqual([
            [undefined, ['b']],
            ['Job', ['a', 'd']],
            ['Customer', ['c']],
        ]);
    });

    it('draws a trigger named "Insert field" that shows the word "Field"', async () => {
        await mountEditor();
        expect(trigger()?.getAttribute('aria-label')).toBe('Insert field');
        expect(trigger()?.textContent?.trim()).toBe('Field');
        expect(trigger()?.getAttribute('aria-haspopup')).toBe('menu');
        expect(trigger()?.disabled).toBe(false);
    });

    it('is drawn after the table button and before an action', async () => {
        const { container } = await mountEditor({
            tables: true,
            toolbarActions: [{ key: 'sign', label: 'Sign', icon: 'span', run: () => undefined }],
        });
        const toolbar = container.querySelector('[data-testid="rich-editor-toolbar"]')!;
        const order = [...toolbar.querySelectorAll('[data-testid]')].map((el) =>
            el.getAttribute('data-testid'),
        );
        const table = order.indexOf('rich-editor-table');
        const fields = order.indexOf('rich-editor-fields');
        const action = order.indexOf('rich-editor-action');
        expect(table).toBeGreaterThanOrEqual(0);
        expect(fields).toBeGreaterThan(table);
        expect(action).toBeGreaterThan(fields);
    });

    it('draws a toolbar for the menu alone, and none with menu: false', async () => {
        const { container } = await mountEditor({ features: [] });
        expect(container.querySelector('[data-testid="rich-editor-toolbar"]')).not.toBeNull();
        cleanup();
        await mountEditor({}, { fields: FIELDS, trigger: false, menu: false });
        expect(trigger()).toBeNull();
    });

    it('is not drawn before the run time arrives', () => {
        render(<RichEditor defaultValue="" mergeFields={{ fields: FIELDS, trigger: false }} />);
        expect(trigger()).toBeNull();
    });

    it('is disabled while read-only', async () => {
        await mountEditor({ readonly: true });
        expect(trigger()?.disabled).toBe(true);
    });

    it('opens on the press of the pointer, and not on a bare click', async () => {
        await mountEditor();
        fireEvent.click(trigger()!);
        await settle();
        expect(menu()).toBeNull();
        await openMenu();
        expect(menu()?.getAttribute('role')).toBe('menu');
    });

    it('shows the groups with their rows and {{token}} hints', async () => {
        await mountEditor();
        await openMenu();
        const headings = [...menu()!.querySelectorAll('[role="group"]')].map((group) =>
            group.firstElementChild?.getAttribute('role') === 'menuitem'
                ? undefined
                : group.firstElementChild?.textContent?.trim(),
        );
        expect(headings).toEqual(['Customer', 'Job', 'Workshop']);
        expect(menu()!.querySelectorAll('[data-slot="menu-separator"]')).toHaveLength(2);
        expect(rows().map((item) => item.textContent?.trim())).toEqual([
            'First name{{first_name}}',
            'Last name{{last_name}}',
            'Job number{{job_number}}',
            'Bike{{bike}}',
            'Total{{total}}',
            'Workshop name{{workshop_name}}',
        ]);
        expect(row('Total')?.querySelector('.font-mono')?.textContent).toBe('{{total}}');
    });

    it('inserts the chosen field at the caret, says so, and returns the focus to the text', async () => {
        const { editor } = await mountEditor();
        act(() => {
            editor.commands.setTextSelection(5);
        });
        await openMenu();
        await act(async () => {
            row('Total')!.click();
        });
        await settle();
        expect(editor.getHTML()).toBe('<p>Pay:{{total}}</p>');
        expect(document.body.querySelector('[role="status"]')?.textContent).toBe(
            'Field Total inserted',
        );
        expect(editor.view.dom.contains(document.activeElement)).toBe(true);
        expect(menu()).toBeNull();
    });

    it('closes on Escape and returns the focus to the text', async () => {
        const { editor } = await mountEditor();
        await openMenu();
        fireEvent.keyDown(menu()!, { key: 'Escape' });
        await settle();
        await settle();
        expect(menu()).toBeNull();
        expect(editor.view.dom.contains(document.activeElement)).toBe(true);
    });

    it('shows a renamed field renamed on the next open', async () => {
        const { redraw } = await mountEditor();
        redraw({
            fields: FIELDS.map((field) =>
                field.token === 'bike' ? { ...field, label: 'Bicycle' } : field,
            ),
            trigger: false,
        });
        await settle();
        await openMenu();
        expect(row('Bicycle')).toBeDefined();
        expect(row('Bike')).toBeUndefined();
    });
});
