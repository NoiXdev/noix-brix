import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import CodeEditorView from './CodeEditorView.vue';

enableAutoUnmount(afterEach);
afterEach(() => {
    vi.useRealTimers();
});

// jsdom lays nothing out, so a `Range` has no rectangles at all; the editor asks a range for them
// when it scrolls the caret into view.
if (typeof Range.prototype.getClientRects !== 'function') {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
}

/** The editors are built a few ticks after the mount, once the library's chunk has arrived. */
async function page() {
    const wrapper = mount(CodeEditorView, { attachTo: document.body });
    // Bounded at four seconds, which a loaded machine needs for twelve editors.
    for (let attempt = 0; attempt < 400; attempt += 1) {
        if (document.querySelectorAll('.cm-content').length === 12) return wrapper;
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error('the page never built its twelve editors');
}

const contents = () => [...document.querySelectorAll<HTMLElement>('.cm-content')];
const buttonNamed = (name: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => button.textContent?.trim() === name,
    )!;

describe('the code editor page', () => {
    it('renders its sections in order, and the family it takes its facts from', async () => {
        const view = await page();
        expect(view.findComponent(FamilyPage).props('family')).toBe('code-editor');

        const text = view.text();
        const at = [
            'Every kind of mark',
            'No grammar at all',
            'Switch the grammar',
            'Go to a line',
            'Problems from the server',
            'A new text from the server',
            'Diagnostics',
            'Tab indents',
            'Read-only',
            'A shorter box',
            'Limits and states',
            'When the editor cannot load',
            'Beside the fields it ships with',
            'Usage',
        ].map((title) => text.indexOf(title));
        expect(at.every((index) => index >= 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
        expect(document.querySelectorAll('[data-slot="code-editor"]')).toHaveLength(12);
    });

    it('moves the caret to a section of the outline', async () => {
        await page();
        const content = contents()[3]!;

        buttonNamed('Parts').click();

        expect(content.contains(document.activeElement)).toBe(true);
        const selection = document.getSelection();
        expect(selection?.anchorNode?.textContent).toContain('Parts');
        // A height below the default least height takes effect.
        const box = content.closest<HTMLElement>('[data-slot="code-editor"]')!;
        expect(box.style.height).toBe('180px');
        expect(box.style.minHeight).not.toBe('320px');
    });

    it('selects the misspelt key the stand-in server reports', async () => {
        await page();
        vi.useFakeTimers();

        buttonNamed('Check with the server').click();
        await vi.advanceTimersByTimeAsync(600);

        const status = document.querySelectorAll('[role="status"]');
        expect([...status].map((element) => element.textContent).join(' ')).toContain(
            'Line 3: {bench_nmae}',
        );
    });

    it('marks the empty note invalid, with its placeholder', async () => {
        await page();
        const box = document.querySelectorAll<HTMLElement>('[data-slot="code-editor"]')[10]!;

        expect(box.getAttribute('aria-invalid')).toBe('true');
        expect(box.style.maxHeight).toBe('200px');
        expect(box.querySelector('.cm-placeholder')?.textContent).toContain('collect the bike');
        expect(contents()[10]!.getAttribute('aria-invalid')).toBe('true');
    });

    it("lists the job card's three problems under its editor", async () => {
        await page();
        const box = document.querySelectorAll<HTMLElement>('[data-slot="code-editor"]')[6]!;
        const list = box.querySelector('[data-slot="code-editor-problems"]');
        expect(list?.getAttribute('aria-label')).toBe('Problems: 3');
        expect(list?.querySelectorAll('button')).toHaveLength(3);
    });
});
