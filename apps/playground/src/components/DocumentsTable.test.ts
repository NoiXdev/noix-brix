import { DRAG_ITEMS_TYPE } from '@noix-dev/brix-core';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import DocumentsTable from './DocumentsTable.vue';

enableAutoUnmount(afterEach);

function transfer() {
    const data: Record<string, string> = {};
    const out = {
        types: [] as string[],
        dropEffect: 'move',
        effectAllowed: 'all',
        files: [],
        items: [],
        setData: (type: string, value: string) => {
            data[type] = value;
            if (!out.types.includes(type)) out.types.push(type);
        },
        getData: (type: string) => data[type] ?? '',
        clearData: () => {
            for (const key of Object.keys(data)) delete data[key];
            out.types = [];
        },
        setDragImage: () => {},
    };
    return out;
}

function fire(el: Element, type: string, dataTransfer: ReturnType<typeof transfer>) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
    el.dispatchEvent(event);
    return event;
}

const row = (key: string) =>
    document.querySelector<HTMLElement>(`tr[data-testid="data-table-row"][data-row-key="${key}"]`)!;
const inFolder = (key: string) => row(key).querySelectorAll('td');

describe('the documents table', () => {
    it('documents drag, folders do not', async () => {
        mount(DocumentsTable, { attachTo: document.body });
        await flushPromises();
        expect(row('quote-1042').getAttribute('draggable')).toBe('true');
        expect(row('invoices').hasAttribute('draggable')).toBe(false);
    });

    it('a document dropped on a folder moves into it', async () => {
        const page = mount(DocumentsTable, { attachTo: document.body });
        await flushPromises();
        const data = transfer();
        fire(row('quote-1042'), 'dragstart', data);
        expect(JSON.parse(data.getData(DRAG_ITEMS_TYPE)).items[0].label).toBe('quote-job-1042.pdf');
        fire(row('invoices'), 'dragenter', data);
        await flushPromises();
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        fire(row('invoices'), 'drop', data);
        await flushPromises();
        const cells = inFolder('quote-1042');
        expect(cells[cells.length - 2]!.textContent).toContain('Invoices');
        expect(page.get('[role="status"]').text()).toBe('Moved 1 to Invoices');
    });

    it('Move to… opens the dialog for the chosen rows', async () => {
        const page = mount(DocumentsTable, { attachTo: document.body });
        await flushPromises();
        const move = page.get('[data-testid="documents-table-move"]');
        expect(move.attributes('disabled')).toBeDefined();
        expect(move.text()).toBe('Move to…');
        await page.get('[data-testid="data-table-select-front-wheel"]').trigger('click');
        await flushPromises();
        expect(move.attributes('disabled')).toBeUndefined();
        await move.trigger('click');
        await flushPromises();
        const dialog = document.querySelector('[role="dialog"]')!;
        expect(dialog.textContent).toContain('Pick the folder.');
        expect(dialog.querySelector('#documents-table-folder')).not.toBeNull();
    });
    it('a document dropped on a crumb above the table says where it went', async () => {
        mount(DocumentsTable, { attachTo: document.body });
        await flushPromises();
        const data = transfer();
        fire(row('front-wheel'), 'dragstart', data);
        const crumb = [...document.querySelectorAll('[data-slot="breadcrumbs-link"]')].find(
            (link) => link.textContent === 'Mara Linden',
        )!;
        fire(crumb, 'dragenter', data);
        await flushPromises();
        fire(crumb, 'drop', data);
        await flushPromises();
        expect(document.querySelector('[role="status"]')!.textContent).toBe(
            'Moved 1 to Mara Linden',
        );
    });
});
