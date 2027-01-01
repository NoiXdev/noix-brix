import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    actionsThatFit,
    collectionStop,
    dockedActions,
    selectAllWords,
    tabBarInset,
} from './selectionBar';

afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

describe('actionsThatFit', () => {
    const more = 100;

    it('shows every action, with no room for the menu button, while they fit', () => {
        expect(actionsThatFit([80, 80, 80], 256, { more })).toBe(3);
    });

    it('folds from the end and keeps room for the menu button once one does not fit', () => {
        // 255 is one short of three; the button and its gap leave room for one.
        expect(actionsThatFit([80, 80, 80], 255, { more })).toBe(1);
        expect(actionsThatFit([80, 80, 80, 80], 276, { more })).toBe(2);
        expect(actionsThatFit([80, 80, 80, 80], 275, { more })).toBe(1);
    });

    it('may show none', () => {
        expect(actionsThatFit([80, 80], 120, { more })).toBe(0);
        expect(actionsThatFit([80], 40, { more })).toBe(0);
    });

    it('never skips an action that is too wide for a later one that would fit', () => {
        expect(actionsThatFit([300, 20, 20], 260, { more })).toBe(0);
    });

    it('keeps the button when the menu holds a row of its own', () => {
        expect(actionsThatFit([80, 80], 276, { more, always: true })).toBe(2);
        expect(actionsThatFit([80, 80], 275, { more, always: true })).toBe(1);
    });

    it('forgives a fraction of a pixel, and takes no actions at all', () => {
        expect(actionsThatFit([80.2, 80.2], 168, { more })).toBe(2);
        expect(actionsThatFit([], 0, { more })).toBe(0);
    });
});

describe('dockedActions', () => {
    const icon = () => null;

    it('draws the first two with an icon and folds the rest in order', () => {
        const actions = [
            { label: 'Rename' },
            { label: 'Move', icon },
            { label: 'Share', icon },
            { label: 'Delete', icon },
        ];
        const { shown, folded } = dockedActions(actions);
        expect(shown.map((action) => action.label)).toEqual(['Move', 'Share']);
        expect(folded.map((action) => action.label)).toEqual(['Rename', 'Delete']);
    });
});

describe('tabBarInset', () => {
    function bar(top: number, bottom: number): void {
        const element = document.createElement('nav');
        element.dataset.slot = 'nav-tab-bar';
        element.getBoundingClientRect = () =>
            ({ top, bottom, height: bottom - top }) as unknown as DOMRect;
        document.body.append(element);
    }

    it('is 0 with no tab bar, a hidden one and one that is not at the foot', () => {
        expect(tabBarInset(document)).toBe(0);
        bar(0, 0);
        expect(tabBarInset(document)).toBe(0);
        bar(100, 156);
        expect(tabBarInset(document)).toBe(0);
    });

    it('is the height a drawn one takes', () => {
        bar(window.innerHeight - 56, window.innerHeight);
        expect(tabBarInset(document)).toBe(56);
    });
});

describe('collectionStop', () => {
    it('finds the first stop inside, passing over what Tab does not reach', () => {
        document.body.innerHTML = `
            <div id="list">
                <button tabindex="-1">Box</button>
                <button disabled>Off</button>
                <div hidden><button>Hidden</button></div>
                <div id="row" tabindex="0">Row</div>
                <button>Later</button>
            </div>`;
        expect(collectionStop(document.getElementById('list'))?.id).toBe('row');
    });

    it('takes the element itself when it is a stop, or when it holds none', () => {
        document.body.innerHTML =
            '<div id="a" tabindex="0"><button>In</button></div><div id="b"></div>';
        expect(collectionStop(document.getElementById('a'))?.id).toBe('a');
        const bare = collectionStop(document.getElementById('b'));
        expect(bare?.id).toBe('b');
        expect(bare?.getAttribute('tabindex')).toBe('-1');
    });

    it('is null for nothing and for an element that has left the page', () => {
        expect(collectionStop(null)).toBeNull();
        expect(collectionStop(document.createElement('div'))).toBeNull();
    });
});

describe('selectAllWords', () => {
    it('fills the number in, or takes its place away with the colon before it', () => {
        expect(selectAllWords('Select all {total}', '1,214')).toBe('Select all 1,214');
        expect(selectAllWords('Select all {total}', null)).toBe('Select all');
        expect(selectAllWords('Tout sélectionner\u202f: {total}', null)).toBe('Tout sélectionner');
    });
});
