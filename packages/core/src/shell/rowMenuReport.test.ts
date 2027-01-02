import { describe, expect, it } from 'vitest';
import { createRowMenuReport } from './rowMenuReport';

function report() {
    const said: string[] = [];
    const say = (row: string, open: boolean): void => void said.push(`${row} ${open}`);
    return { said, say, menus: createRowMenuReport<string>() };
}

describe('createRowMenuReport', () => {
    it('says an opening and a closing once each, however often they are reported', () => {
        const { said, say, menus } = report();
        menus.opened(1, 'Gazelle', say);
        menus.opened(1, 'Gazelle', say);
        menus.closed(1, say);
        menus.closed(1, say);
        expect(said).toEqual(['Gazelle true', 'Gazelle false']);
    });

    it('says a switch as a close and an open, and nothing for the late close of the first', () => {
        const { said, say, menus } = report();
        menus.opened(1, 'Gazelle', say);
        menus.opened(2, 'Batavus', say);
        menus.closed(1, say);
        expect(said).toEqual(['Gazelle true', 'Gazelle false', 'Batavus true']);
    });

    it('takes the keys 1 and "1" for two rows', () => {
        const { said, say, menus } = report();
        menus.opened(1, 'Gazelle', say);
        menus.closed('1', say);
        expect(said).toEqual(['Gazelle true']);
    });
});
