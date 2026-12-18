import type { Editor } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import RichEditor from './RichEditor.vue';
import RichEditorFieldMenu from './RichEditorFieldMenu.vue';
import { groupMergeFields } from './fieldMenu';
import type { RichEditorMergeFields } from './presets';

/** The merge-field preset's toolbar menu, through the editor that draws it. The real libraries. */

const mounted: VueWrapper[] = [];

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
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

const FIELDS = [
    { token: 'first_name', label: 'First name', group: 'Customer' },
    { token: 'last_name', label: 'Last name', group: 'Customer' },
    { token: 'job_number', label: 'Job number', group: 'Job' },
    { token: 'bike', label: 'Bike', group: 'Job' },
    { token: 'total', label: 'Total', group: 'Job' },
    { token: 'workshop_name', label: 'Workshop name', group: 'Workshop' },
] as const;

const editorOf = (wrapper: VueWrapper): Editor =>
    (wrapper.vm as unknown as { editor: Editor }).editor;

async function mountEditor(
    props: Record<string, unknown> = {},
    mergeFields: RichEditorMergeFields = { fields: FIELDS, trigger: false },
) {
    const wrapper = mount(RichEditor, {
        props: { modelValue: '<p>Pay:</p>', mergeFields, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    for (let tries = 0; tries < 40 && editorOf(wrapper) === undefined; tries += 1) {
        await settle();
    }
    await settle();
    return wrapper;
}

const trigger = () =>
    document.body.querySelector<HTMLButtonElement>('[data-testid="rich-editor-fields"]');

async function openMenu() {
    trigger()!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    await flushPromises();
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
        const wrapper = await mountEditor({
            tables: true,
            toolbarActions: [{ key: 'sign', label: 'Sign', icon: 'span', run: () => undefined }],
        });
        const toolbar = wrapper.get('[data-testid="rich-editor-toolbar"]').element;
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
        const wrapper = await mountEditor({ features: [] });
        expect(wrapper.find('[data-testid="rich-editor-toolbar"]').exists()).toBe(true);
        mounted.splice(0).forEach((each) => each.unmount());
        await mountEditor({}, { fields: FIELDS, trigger: false, menu: false });
        expect(trigger()).toBeNull();
    });

    it('is not drawn before the run time arrives', () => {
        const wrapper = mount(RichEditor, {
            props: { modelValue: '', mergeFields: { fields: FIELDS, trigger: false } },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        expect(trigger()).toBeNull();
    });

    it('is disabled while read-only', async () => {
        await mountEditor({ readonly: true });
        expect(trigger()?.disabled).toBe(true);
    });

    it('shows the groups with their rows and {{token}} hints', async () => {
        await mountEditor();
        await openMenu();
        expect(menu()?.getAttribute('role')).toBe('menu');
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
        const wrapper = await mountEditor();
        const editor = editorOf(wrapper);
        editor.commands.setTextSelection(5);
        await openMenu();
        row('Total')!.click();
        await flushPromises();
        await settle();
        expect(editor.getHTML()).toBe('<p>Pay:{{total}}</p>');
        expect(wrapper.get('[role="status"]').text()).toBe('Field Total inserted');
        expect(editor.view.dom.contains(document.activeElement)).toBe(true);
        expect(menu()).toBeNull();
    });

    it('closes on Escape and returns the focus to the text', async () => {
        const wrapper = await mountEditor();
        await openMenu();
        menu()!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        await settle();
        expect(menu()).toBeNull();
        expect(editorOf(wrapper).view.dom.contains(document.activeElement)).toBe(true);
    });

    it('shows a renamed field renamed on the next open', async () => {
        const fields = ref<RichEditorMergeFields['fields']>(FIELDS);
        const Host = defineComponent({
            setup: () => () =>
                h(RichEditor, {
                    modelValue: '<p>Pay:</p>',
                    mergeFields: { fields: fields.value, trigger: false },
                }),
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const inner = wrapper.findComponent(RichEditor);
        for (let tries = 0; tries < 40 && trigger() === null; tries += 1) await settle();
        fields.value = FIELDS.map((field) =>
            field.token === 'bike' ? { ...field, label: 'Bicycle' } : field,
        );
        await settle();
        await openMenu();
        expect(row('Bicycle')).toBeDefined();
        expect(row('Bike')).toBeUndefined();
        expect(inner.emitted('update:modelValue')).toBeUndefined();
    });
});
