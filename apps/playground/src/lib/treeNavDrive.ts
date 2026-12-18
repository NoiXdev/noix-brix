/**
 * The tree navigation's open states, for both playgrounds' pages: the two surfaces its page draws
 * only while something is going on. The drop mark is a dashed edge on a wash, which no row has at
 * rest, and the row menu is a panel over the page. Each looks its surface up when it is DRIVEN and
 * throws, naming what it pressed, when the surface is absent (the `OpenState` contract in
 * `measureContrast.ts`). Nothing here focuses an element, so nothing can scroll the page.
 */
import type { OpenState } from './measureContrast';
import { need, until } from './mediaDrive';

/** The row of the tree in `testid`'s column whose name is `label`, or a throw naming both. */
function rowNamed(testid: string, label: string): HTMLElement {
    const found = [
        ...need(testid).querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]'),
    ].find((row) => row.querySelector('[data-slot="tree-nav-label"]')?.textContent === label);
    if (!found) throw new Error(`no row named "${label}" in "${testid}"`);

    return found;
}

/** A drag event as an engine sends it over the tree: a plain event carrying a `dataTransfer`. */
function dragOn(target: EventTarget, type: string): void {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: { dropEffect: 'move', types: ['text/plain'], getData: () => 'Rim tape' },
    });
    target.dispatchEvent(event);
}

const marked = (row: HTMLElement): boolean => row.classList.contains('outline-dashed');
const menus = (): number => document.body.querySelectorAll('[role="menu"]').length;

export const treeNavOpenStates: OpenState[] = [
    {
        name: 'a row marked under a drag',
        // The mark recolours a row the page already has: no element appears. The check below is
        // what stands in for the instrument's element count.
        addsNoElement: true,
        open: async () => {
            const row = rowNamed('tree-nav-states', 'Returns');
            dragOn(row, 'dragenter');
            if (!(await until(() => marked(row)))) {
                throw new Error('the row "Returns" took no drop mark under the drag');
            }
        },
        close: async () => {
            // A drag ends with `dragend` on its source, which the tree hears on the document.
            dragOn(document, 'dragend');
            if (!(await until(() => !marked(rowNamed('tree-nav-states', 'Returns'))))) {
                throw new Error('the row "Returns" kept its drop mark after the drag ended');
            }
        },
    },
    {
        name: "a row's menu open, from Shift+F10",
        open: async () => {
            if (menus() > 0) throw new Error('a menu was already open: a state was left open');
            const row = rowNamed('tree-nav-column', 'Inbox');
            row.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key: 'F10',
                    shiftKey: true,
                    bubbles: true,
                    cancelable: true,
                }),
            );
            if (!(await until(() => menus() > 0 && row.hasAttribute('data-menu-open')))) {
                throw new Error('Shift+F10 on the row "Inbox" opened no menu');
            }
        },
        close: async () => {
            const menu = document.body.querySelector<HTMLElement>('[role="menu"]');
            menu?.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            if (!(await until(() => menus() === 0))) {
                throw new Error('the row menu is still open after Escape');
            }
            // Ends the key's held `contextmenu` (core's holdKeyContextmenu), as a press would.
            document.dispatchEvent(new Event('pointerdown'));
        },
    },
];
