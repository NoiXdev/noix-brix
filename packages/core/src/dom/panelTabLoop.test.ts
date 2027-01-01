import { afterEach, describe, expect, it } from 'vitest';
import { panelTabTarget, tabStops } from './panelTabLoop';

// The module's promises, from its docblock: the region's stops in document order, then the rows
// as one stop, looping both ways; entry from the panel at the first stop going forwards and at
// the rows going backwards; the row stop is the last row that held the focus, else the first
// enabled row; a region with no control leaves the rows alone; nothing at all gives `null`.

afterEach(() => {
    document.body.innerHTML = '';
});

function panelOf(html: string): HTMLElement {
    const panel = document.createElement('div');
    panel.tabIndex = -1;
    panel.innerHTML = html;
    document.body.append(panel);
    return panel;
}

const byId = (id: string) => document.getElementById(id)!;
const PANEL = `
    <div id="region">
        <button id="a" role="radio" tabindex="0"></button>
        <button id="a2" role="radio" tabindex="-1"></button>
        <button id="b"></button>
    </div>
    <div id="rows">
        <div id="r1" role="menuitem" tabindex="-1"></div>
        <div id="r2" role="menuitem" tabindex="-1"></div>
    </div>`;

function target(from: string, backwards = false, lastRow?: string) {
    return panelTabTarget({
        region: byId('region'),
        rows: [byId('r1'), byId('r2')],
        lastRow: lastRow === undefined ? null : byId(lastRow),
        from: byId(from),
        backwards,
    })?.id;
}

describe('tabStops', () => {
    it('lists what Tab stops on, in document order, and skips a roving option and a disabled one', () => {
        const panel = panelOf(`
            <a id="l1">no address</a><a id="l2" href="/bench">bench</a>
            <button id="b1"></button><button id="b2" disabled></button>
            <input id="i1" /><input id="i2" type="hidden" />
            <span id="s1" tabindex="0"></span><span id="s2" tabindex="-1"></span>
            <div inert><button id="b3"></button></div>
        `);
        expect(tabStops(panel).map((el) => el.id)).toEqual(['l2', 'b1', 'i1', 's1']);
    });

    it('skips a control that matches :disabled, a disabled fieldset included', () => {
        const panel = panelOf(`
            <fieldset disabled>
                <legend><button id="b1"></button></legend>
                <button id="b2"></button><input id="i1" /><select id="s1"></select>
            </fieldset>
            <input id="i2" disabled /><textarea id="t1" disabled></textarea><button id="b3"></button>
        `);
        expect(tabStops(panel).map((el) => el.id)).toEqual(['b1', 'b3']);
    });

    it('skips a control inside [hidden], and one that is hidden itself', () => {
        const panel = panelOf(`
            <div hidden><button id="b1"></button></div>
            <button id="b2" hidden></button><button id="b3"></button>
        `);
        expect(tabStops(panel).map((el) => el.id)).toEqual(['b3']);
    });

    it('keeps a closed disclosure summary and skips what it hides, nested ones too', () => {
        const panel = panelOf(`
            <details id="d1">
                <summary id="sum1"><span id="in-summary" tabindex="0"></span></summary>
                <button id="b1"></button>
                <details open><summary id="sum2"></summary><button id="b2"></button></details>
            </details>
            <details open id="d3"><summary id="sum3"></summary><button id="b3"></button></details>
        `);
        expect(tabStops(panel).map((el) => el.id)).toEqual(['sum1', 'in-summary', 'sum3', 'b3']);
        (byId('d1') as HTMLDetailsElement).open = true;
        expect(tabStops(panel).map((el) => el.id)).toEqual([
            'sum1',
            'in-summary',
            'b1',
            'sum2',
            'b2',
            'sum3',
            'b3',
        ]);
    });

    it('asks checkVisibility where the element has it, and reads it as the browser does', () => {
        const panel = panelOf(`<button id="b1"></button><button id="b2"></button>`);
        const asked: unknown[] = [];
        Object.assign(byId('b1'), {
            checkVisibility: (options: unknown) => {
                asked.push(options);
                return false;
            },
        });
        Object.assign(byId('b2'), { checkVisibility: () => true });
        expect(tabStops(panel).map((el) => el.id)).toEqual(['b2']);
        expect(asked).toEqual([{ visibilityProperty: true }]);
    });

    it('has none for no region', () => {
        expect(tabStops(null)).toEqual([]);
    });
});

describe('panelTabTarget', () => {
    it('steps past a control that cannot take the focus', () => {
        panelOf(`
            <div id="region">
                <button id="a"></button>
                <div hidden><button id="h"></button></div>
                <fieldset disabled><button id="f"></button></fieldset>
                <button id="b"></button>
            </div>
            <div id="rows"><div id="r1" role="menuitem" tabindex="-1"></div></div>`);
        const next = (from: string, backwards = false) =>
            panelTabTarget({
                region: byId('region'),
                rows: [byId('r1')],
                from: byId(from),
                backwards,
            })?.id;
        expect(next('a')).toBe('b');
        expect(next('b', true)).toBe('a');
    });

    it('walks the region, then the rows as one stop, then the region again', () => {
        panelOf(PANEL);
        expect(target('a')).toBe('b');
        expect(target('b')).toBe('r1');
        expect(target('r1')).toBe('a');
        expect(target('r2')).toBe('a');
    });

    it('runs the other way with Shift+Tab', () => {
        panelOf(PANEL);
        expect(target('a', true)).toBe('r1');
        expect(target('r2', true)).toBe('b');
        expect(target('b', true)).toBe('a');
    });

    it('enters from the panel at the first stop, and at the rows backwards', () => {
        const panel = panelOf(PANEL);
        panel.id = 'panel';
        expect(target('panel')).toBe('a');
        expect(target('panel', true)).toBe('r1');
    });

    it('comes back to the row that last held the focus', () => {
        panelOf(PANEL);
        expect(target('b', false, 'r2')).toBe('r2');
        expect(target('a', true, 'r2')).toBe('r2');
    });

    it('takes the first row when the last one is no longer an enabled row', () => {
        panelOf(PANEL);
        const gone = document.createElement('div');
        expect(
            panelTabTarget({
                region: byId('region'),
                rows: [byId('r1'), byId('r2')],
                lastRow: gone,
                from: byId('b'),
                backwards: false,
            })?.id,
        ).toBe('r1');
    });

    it('leaves the rows as the only stop when the region has no control', () => {
        panelOf(`<div id="region"><p>Version 1.4.2</p></div><div id="r1" tabindex="-1"></div>`);
        const loop = { region: byId('region'), rows: [byId('r1')], from: byId('r1') };
        expect(panelTabTarget({ ...loop, backwards: false })?.id).toBe('r1');
        expect(panelTabTarget({ ...loop, backwards: true })?.id).toBe('r1');
    });

    it('loops the region alone when there is no row', () => {
        panelOf(PANEL);
        const loop = { region: byId('region'), rows: [], from: byId('b'), backwards: false };
        expect(panelTabTarget(loop)?.id).toBe('a');
    });

    it('skips a group that is a stop around its own items', () => {
        panelOf(`
            <div id="region"><div id="group" tabindex="0"><button id="a"></button></div><button id="b"></button></div>
            <div id="r1" tabindex="-1"></div>`);
        const loop = { region: byId('region'), rows: [byId('r1')] };
        expect(panelTabTarget({ ...loop, from: byId('a'), backwards: false })?.id).toBe('b');
        expect(panelTabTarget({ ...loop, from: byId('b'), backwards: true })?.id).toBe('a');
    });

    it('gives nothing for a panel with no stop at all', () => {
        expect(panelTabTarget({ region: null, rows: [], from: null, backwards: false })).toBe(null);
    });
});
