import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachPoliteRegion, POLITE_REGION_ATTRIBUTE, sayPolitely } from './politeRegion';

// The module's promises, from its docblock: one region per document at the end of `body`, there
// before anything is said, gone with its last holder, and a clear that leaves a later sentence.

const region = () => document.querySelector<HTMLElement>(`[${POLITE_REGION_ATTRIBUTE}="polite"]`);

afterEach(() => {
    document.body.innerHTML = '';
});

describe('the polite live region', () => {
    it('is one polite, atomic, visually hidden element at the end of body', () => {
        document.body.innerHTML = '<table><tr><th>Amount</th></tr></table>';
        const detach = attachPoliteRegion();
        const second = attachPoliteRegion();
        expect(document.querySelectorAll(`[${POLITE_REGION_ATTRIBUTE}]`)).toHaveLength(1);
        expect(document.body.lastElementChild).toBe(region());
        expect(region()?.getAttribute('aria-live')).toBe('polite');
        expect(region()?.getAttribute('aria-atomic')).toBe('true');
        expect(region()?.style.position).toBe('absolute');
        expect(region()?.style.overflow).toBe('hidden');
        expect(region()?.style.width).toBe('1px');
        expect(region()?.textContent).toBe('');
        detach();
        expect(region()).not.toBeNull();
        second();
        expect(region()).toBeNull();
    });

    it('says a sentence and empties it again, but leaves a later sentence alone', () => {
        const held = attachPoliteRegion();
        const first = sayPolitely('Parts at cost, before VAT');
        expect(region()?.textContent).toBe('Parts at cost, before VAT');
        const second = sayPolitely('Hours booked on a job');
        first.clear();
        expect(region()?.textContent).toBe('Hours booked on a job');
        second.clear();
        expect(region()?.textContent).toBe('');
        second.clear();
        held();
        expect(region()).toBeNull();
    });

    it('detaches once however often its detach is called', () => {
        const a = attachPoliteRegion();
        const b = attachPoliteRegion();
        a();
        a();
        expect(region()).not.toBeNull();
        b();
        expect(region()).toBeNull();
    });

    // Fails if: the hidden box is written as a style attribute, which a strict style policy drops.
    it('sets its hidden box through the style object, never a style attribute', () => {
        const set = vi.spyOn(Element.prototype, 'setAttribute');
        const detach = attachPoliteRegion();
        expect(set.mock.calls.map(([name]) => name)).not.toContain('style');
        expect(region()?.style.clip).toMatch(/^rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)$/);
        set.mockRestore();
        detach();
    });

    // Fails if: a clear empties a later sentence that happens to have the same words.
    it('leaves a later sentence with the same words alone', () => {
        const first = sayPolitely('Parts at cost, before VAT');
        const second = sayPolitely('Parts at cost, before VAT');
        first.clear();
        expect(region()?.textContent).toBe('Parts at cost, before VAT');
        second.clear();
        expect(region()).toBeNull();
    });

    // Fails if: a second copy of the module takes the region away from the first one's holder.
    it('is shared by two copies of the module, which count their holders on the region', async () => {
        const held = attachPoliteRegion();
        vi.resetModules();
        const other = await import('./politeRegion');
        const theirs = other.attachPoliteRegion();
        held();
        expect(region()).not.toBeNull();
        const said = other.sayPolitely('Hours booked on a job');
        expect(document.querySelectorAll(`[${POLITE_REGION_ATTRIBUTE}]`)).toHaveLength(1);
        said.clear();
        theirs();
        expect(region()).toBeNull();
    });

    it('works in the document it is given', () => {
        const doc = document.implementation.createHTMLDocument('frame');
        const detach = attachPoliteRegion(doc);
        sayPolitely('Bench time', doc);
        expect(doc.querySelector(`[${POLITE_REGION_ATTRIBUTE}]`)?.textContent).toBe('Bench time');
        expect(region()).toBeNull();
        detach();
    });
});
