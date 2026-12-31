import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open state beside the component, so the only way to reach it is through
// what it hands `FamilyPage`; the real page is rendered around it.
const declared: { current: OpenState[] | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

import { RichEditorView } from './RichEditorView';

/**
 * The editors are the real ones, built with the real library in the effect after the mount. What
 * is pinned here is the page's intent: the five editors in the Vue page's order, the field's id
 * and description on the editable area the library creates, and the one declared state, driven
 * through the same test ids as the Vue page's.
 */

installDomShims();
// jsdom lays nothing out, so a `Range` has no rectangles at all. The editor asks a range for them
// when it scrolls the caret into view after the link dialog hands the focus back, which the close
// below does; a range that answers with none is what a page that draws nothing would report.
if (typeof Range.prototype.getClientRects !== 'function') {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
}
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const areas = (container: HTMLElement): HTMLElement[] => [
    ...container.querySelectorAll<HTMLElement>('[contenteditable="true"]'),
];
/** Every built editable area, read-only ones included, and not the chips inside them. */
const built = (container: HTMLElement): HTMLElement[] => [
    ...container.querySelectorAll<HTMLElement>(
        '[data-testid="rich-editor-content"] > [contenteditable]',
    ),
];

/** Renders the page and waits until every editor, the preset ones included, is built. */
async function page() {
    const view = render(<RichEditorView />);
    for (let tries = 0; tries < 100 && built(view.container).length < 18; tries += 1) {
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));
    }
    const boxes = [...view.container.querySelectorAll<HTMLElement>('[data-slot="rich-editor"]')];
    const area = (index: number) =>
        boxes[index]!.querySelector<HTMLElement>(
            '[data-testid="rich-editor-content"] > [contenteditable]',
        )!;
    return { ...view, boxes, area };
}

describe('the rich editor page', () => {
    it('renders its blocks in the Vue page order, and the usage from the door', async () => {
        const { container } = render(<RichEditorView />);
        // The preset demos build once their libraries have arrived through `import()`.
        for (let tries = 0; tries < 100 && built(container).length < 18; tries += 1) {
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));
        }
        const text = container.textContent ?? '';
        const at = [
            'Everything the content styles draw',
            'A short note',
            'An allowlist',
            'Remove formatting',
            "The workshop's own buttons",
            'Mentions',
            'A table',
            'Pictures by upload',
            'Merge fields',
            'Merge fields, read-only',
            "A chip row of the caller's own",
            "A toolbar menu of the workshop's own",
            'A document as JSON',
            'Empty',
            'Asking for a link',
            'Beside the fields it ships with',
            'Invalid',
            'Invalid, with merge fields',
            'Usage',
        ].map((title) => text.indexOf(title));

        expect(at.every((index) => index >= 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
        expect(container.querySelectorAll('[data-slot="rich-editor"]')).toHaveLength(18);
        expect(built(container)).toHaveLength(18);
        // The read-only notice is the one area that is not editable.
        expect(areas(container)).toHaveLength(17);
        const presetBoxes = container.querySelectorAll('[data-slot="rich-editor"]');
        expect(presetBoxes[5]!.querySelector('[data-type="mention"][data-id="ml"]')).not.toBeNull();
        expect(presetBoxes[6]!.querySelectorAll('th')).toHaveLength(3);
        expect(presetBoxes[6]!.querySelector('[data-testid="rich-editor-table"]')).not.toBeNull();
        expect(presetBoxes[7]!.querySelector('[role="status"]')).not.toBeNull();
        expect(text).toContain("import { RichEditor } from '@noix-dev/brix-react/rich-editor';");
    });

    it('draws one of each rule the content styles carry in the first editor', () => {
        const { container } = render(<RichEditorView />);
        const first = areas(container)[0]!;

        for (const tag of ['h2', 'h3', 'ol', 'ul', 'a', 'code', 'blockquote', 'hr']) {
            expect(first.querySelector(tag), tag).not.toBeNull();
        }
    });

    it('hands the field its id and its note on the editable area', () => {
        const { container } = render(<RichEditorView />);
        const area = areas(container)[8]!;
        const label = [...container.querySelectorAll('label')].find(
            (element) => element.textContent === 'Job notes',
        )!;

        expect(area.id).toBe(label.htmlFor);
        expect(area.getAttribute('aria-label')).toBe('Job notes');
        expect(
            document.getElementById(area.getAttribute('aria-describedby')!)?.textContent,
        ).toContain('handlebar');
    });

    it('drops what the allowlist leaves out, and draws the workshop’s buttons last', () => {
        const { container } = render(<RichEditorView />);
        const allowlisted = areas(container)[2]!;

        expect(allowlisted.querySelector('u')).toBeNull();
        expect(allowlisted.querySelector('h1')).toBeNull();
        expect(allowlisted.textContent).toContain('Swap the chain');
        const link = allowlisted.querySelector('a')!;
        expect(link.getAttribute('href')).toBe('https://workshop.test/wear');
        expect(link.getAttribute('target')).toBe('_blank');
        expect(link.getAttribute('rel')).toBe('noreferrer noopener');
        expect(link.hasAttribute('class')).toBe(false);
        const workshop = container.querySelectorAll('[data-slot="rich-editor"]')[4]!;
        const buttons = [...workshop.querySelectorAll('[data-testid="rich-editor-action"]')];
        expect(buttons.map((button) => button.getAttribute('data-action'))).toEqual([
            'customer-name',
            'part-number',
        ]);
    });

    it('inserts the placeholder token through the handle', () => {
        const { container } = render(<RichEditorView />);
        const workshop = container.querySelectorAll('[data-slot="rich-editor"]')[4]!;

        act(() =>
            workshop.querySelector<HTMLButtonElement>('[data-action="customer-name"]')!.click(),
        );

        expect(areas(container)[4]!.textContent).toContain('{customer_name}');
    });

    it('marks the empty work-done field invalid', () => {
        const { container } = render(<RichEditorView />);
        const boxes = container.querySelectorAll('[data-slot="rich-editor"]');

        expect(boxes[16]!.getAttribute('aria-invalid')).toBe('true');
        expect(
            boxes[16]!.querySelector('[contenteditable="true"]')!.getAttribute('aria-invalid'),
        ).toBe('true');
        expect(container.textContent).toContain('Write what was done on the bike.');
    });

    it('declares the open states of the Vue page, under the same names', () => {
        render(<RichEditorView />);
        expect(declared.current?.map((state) => state.name)).toEqual([
            'the link dialog open',
            'the table menu open',
            'the Field menu open, Total highlighted',
            'the field list open on {{to',
            'the Snippets menu open',
        ]);
    });

    it('draws the merge field chips in each notice, the unknown one included', async () => {
        const { boxes, area } = await page();
        for (const index of [8, 9, 11]) {
            expect(area(index).querySelectorAll('[data-type="merge-field"]')).toHaveLength(6);
            expect(area(index).querySelector('[data-unknown]')?.textContent).toContain(
                'frame_size',
            );
        }
        expect(area(9).getAttribute('contenteditable')).toBe('false');
        expect(boxes[17]!.getAttribute('aria-invalid')).toBe('true');
        expect(boxes[17]!.querySelector('[data-testid="rich-editor-fields"]')).not.toBeNull();
    });

    it('inserts a field from the caller’s own chip row', async () => {
        const { boxes, area } = await page();
        const row = boxes[10]!.parentElement!.querySelectorAll<HTMLButtonElement>('button');
        const bike = [...row].find((button) => button.textContent?.trim() === 'Bike')!;
        act(() => bike.click());
        expect(
            area(10).querySelector('[data-type="merge-field"][data-token="bike"]'),
        ).not.toBeNull();
    });

    it('draws the workshop’s toolbar: the signature toggle, the Snippets menu, Field and Table', async () => {
        const { boxes } = await page();
        const box = boxes[11]!;
        expect(box.querySelector('[data-action="signature"]')?.hasAttribute('aria-pressed')).toBe(
            true,
        );
        expect(box.querySelector('[data-action="snippets"]')?.getAttribute('aria-haspopup')).toBe(
            'menu',
        );
        expect(box.querySelector('[data-testid="rich-editor-fields"]')).not.toBeNull();
        expect(box.querySelector('[data-testid="rich-editor-table"]')).not.toBeNull();
    });

    it('opens the link dialog through its state, and closes it again', async () => {
        render(<RichEditorView />);
        const [state] = declared.current!;

        await act(() => state!.open());
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        expect(document.querySelector('[data-testid="rich-editor-link-cancel"]')).not.toBeNull();

        await act(() => state!.close());
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        // The focus goes back into the editor a frame after the close; waited for here, so the
        // editor's scroll into view runs inside this case rather than in whichever runs next.
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
        expect(document.activeElement?.getAttribute('contenteditable')).toBe('true');
    });

    it('opens the field list and the Snippets menu through their states, and closes them', async () => {
        await page();
        const state = (name: string) => declared.current!.find((each) => each.name === name)!;
        const list = () => document.querySelector('[data-slot="rich-editor-mention-list"]');

        await act(() => state('the field list open on {{to').open());
        expect(list()?.textContent).toContain('Total');
        await act(() => state('the field list open on {{to').close());
        expect(list()).toBeNull();

        await act(() => state('the Snippets menu open').open());
        const rows = [...document.querySelectorAll('[role="menuitem"]')];
        expect(rows.map((row) => row.textContent?.trim())).toEqual([
            'Opening hours paragraph',
            'Warranty note12 months',
            'Last visit summary',
        ]);
        await act(() => state('the Snippets menu open').close());
        expect(document.querySelector('[role="menuitem"]')).toBeNull();
    });
});
