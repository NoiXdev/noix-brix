import { describe, expect, it } from 'vitest';
import {
    panelStackLayout,
    panelStackNext,
    panelStackOrder,
    type PanelStackInput,
} from './panelStack';

const lay = (input: Partial<PanelStackInput> & { order: readonly string[] }) =>
    panelStackLayout({ minimised: [], room: 2000, ...input });
/** The window's width the approved page speaks of: 16px to each side of the stack. */
const inWindow = (width: number): number => width - 32;

describe('panelStackLayout', () => {
    it('stands three panels from a window of 1196px and folds the oldest below it', () => {
        const order = ['a', 'b', 'c'];
        expect(lay({ order, room: inWindow(1196) }).open).toEqual(order);
        const less = lay({ order, room: inWindow(1195) });
        expect(less).toMatchObject({ open: ['b', 'c'], bars: ['a'], folded: ['a'], certain: true });
    });

    it('stands three panels beside a "+N" from a window of 1264px', () => {
        const order = ['x', 'a', 'b', 'c'];
        const wide = lay({ order, minimised: ['x'], room: inWindow(1264) });
        expect(wide).toMatchObject({ open: ['a', 'b', 'c'], bars: [], more: ['x'] });
        expect(lay({ order, minimised: ['x'], room: inWindow(1263) }).open).toEqual(['b', 'c']);
    });

    it('never folds the last panel, however narrow the room', () => {
        expect(lay({ order: ['a', 'b'], room: 200 }).open).toEqual(['b']);
    });

    it('never folds the enlarged one', () => {
        const drawn = lay({ order: ['a', 'b', 'c'], enlarged: 'a', room: 500 });
        expect(drawn).toMatchObject({ open: ['a'], folded: ['b', 'c'], dialog: 'a' });
    });

    it('is enlarged only while its panel is open', () => {
        expect(lay({ order: ['a'], minimised: ['a'], enlarged: 'a' }).dialog).toBeNull();
        expect(lay({ order: ['a'], enlarged: 'gone' }).dialog).toBeNull();
    });

    it('puts the oldest bars into the menu once the rest reach their narrowest', () => {
        const order = ['a', 'b', 'c', 'd'];
        const all = { order, minimised: order };
        expect(lay({ ...all, room: 4 * 140 + 3 * 12 }).bars).toEqual(order);
        const less = lay({ ...all, room: 4 * 140 + 3 * 12 - 1 });
        expect(less.more).toEqual(['a']);
        expect(less.bars).toEqual(['b', 'c', 'd']);
        // Every bar can be in the menu.
        expect(lay({ ...all, room: 100 })).toMatchObject({ bars: [], more: order });
    });

    it('takes other widths', () => {
        const metrics = { panel: 380, barMin: 200, more: 64, gap: 12 };
        const order = ['a', 'b'];
        expect(lay({ order, minimised: order, room: 411, metrics }).more).toEqual(['a']);
    });

    it('stands the newest and guesses nothing more while nothing is measured', () => {
        for (const room of [null, 0]) {
            const drawn = lay({ order: ['a', 'b', 'c'], room });
            expect(drawn).toMatchObject({ open: ['c'], bars: ['a', 'b'], certain: false });
        }
    });

    it('has one open panel on a phone, in the dialog, and gives the bars the whole room', () => {
        const order = ['a', 'b', 'c'];
        const drawn = lay({ order, phone: true, room: 343 });
        expect(drawn).toMatchObject({ open: ['c'], bars: ['a', 'b'], dialog: 'c' });
        expect(lay({ order, minimised: order, phone: true, room: 343 })).toMatchObject({
            open: [],
            more: ['a', 'b'],
            dialog: null,
        });
    });
});

describe('panelStackOrder', () => {
    it('keeps its own order, adds new ones at the end and drops the ones that left', () => {
        expect(panelStackOrder(['a', 'b', 'c'], ['c', 'n', 'a'], [], [])).toEqual(['a', 'c', 'n']);
    });

    it('counts a panel that is opened again as the newest', () => {
        expect(panelStackOrder(['a', 'b', 'c'], ['a', 'b', 'c'], ['a'], [])).toEqual([
            'b',
            'c',
            'a',
        ]);
        expect(panelStackOrder(['a', 'b'], ['a', 'b'], [], ['a'])).toEqual(['a', 'b']);
    });
});

describe('panelStackNext', () => {
    const drawn = lay({
        order: ['m', 'x', 'y', 'a', 'b', 'c'],
        minimised: ['m', 'x', 'y'],
        room: 3 * 392 + 68 + 2 * 152,
    });

    it('lays the fixture out with a menu, two bars and three panels', () => {
        expect(drawn).toMatchObject({ more: ['m'], bars: ['x', 'y'], open: ['a', 'b', 'c'] });
    });

    it('goes from a panel to the next, the one before, the nearest bar, the menu', () => {
        expect(panelStackNext(drawn, 'b')).toEqual([
            { id: 'c', as: 'panel' },
            { id: 'a', as: 'panel' },
            { id: 'y', as: 'bar' },
            { id: 'm', as: 'bar' },
        ]);
        expect(panelStackNext(drawn, 'c')[0]).toEqual({ id: 'b', as: 'panel' });
    });

    it('goes from a bar to the next bar, the one before, the menu, a panel', () => {
        expect(panelStackNext(drawn, 'x')).toEqual([
            { id: 'y', as: 'bar' },
            { id: 'm', as: 'bar' },
            { id: 'a', as: 'panel' },
        ]);
        expect(panelStackNext(drawn, 'y')[0]).toEqual({ id: 'x', as: 'bar' });
    });

    it('has nowhere to go from the last one', () => {
        expect(panelStackNext(lay({ order: ['a'] }), 'a')).toEqual([]);
    });
});
