import { describe, expect, it } from 'vitest';
import { rowErrorsFromPaths } from './rowErrors';

describe('rowErrorsFromPaths', () => {
    it('reads dot keys into a row and its fields', () => {
        expect(
            rowErrorsFromPaths(
                { 'parts.2.qty': ['Only 2 in stock.'], 'parts.2.part': 'Pick a part.' },
                'parts',
            ),
        ).toEqual({ 2: { fields: { qty: 'Only 2 in stock.', part: 'Pick a part.' } } });
    });

    it('reads bracket keys, with a dot or a bracket after the index', () => {
        expect(
            rowErrorsFromPaths(
                { 'parts[0][qty]': 'Too many.', 'parts[1].note': ['Too long.'] },
                'parts',
            ),
        ).toEqual({ 0: { fields: { qty: 'Too many.' } }, 1: { fields: { note: 'Too long.' } } });
    });

    it('keeps a deeper key as the field, in dot form', () => {
        expect(rowErrorsFromPaths({ 'parts.3.size.front': 'Pick a size.' }, 'parts')).toEqual({
            3: { fields: { 'size.front': 'Pick a size.' } },
        });
        expect(rowErrorsFromPaths({ 'parts[3][size][front]': 'Pick a size.' }, 'parts')).toEqual({
            3: { fields: { 'size.front': 'Pick a size.' } },
        });
    });

    it('reads a key with no field as the row message', () => {
        expect(rowErrorsFromPaths({ 'parts.1': 'This part is gone.' }, 'parts')).toEqual({
            1: { row: 'This part is gone.' },
        });
        expect(rowErrorsFromPaths({ 'parts[1]': ['This part is gone.'] }, 'parts')).toEqual({
            1: { row: 'This part is gone.' },
        });
    });

    it('takes the first message of a list and skips an empty one', () => {
        expect(
            rowErrorsFromPaths(
                { 'parts.0.qty': ['a', 'b'], 'parts.1.qty': [], 'parts.2.qty': '' },
                'parts',
            ),
        ).toEqual({ 0: { fields: { qty: 'a' } } });
    });

    it('ignores another path, a path that only starts the same, and an index that is not a whole number', () => {
        expect(
            rowErrorsFromPaths(
                {
                    'labour.0.hours': 'No.',
                    'partsExtra.0.qty': 'No.',
                    'parts.x.qty': 'No.',
                    'parts.-1.qty': 'No.',
                    'parts.1.5.qty': 'No.',
                    parts: 'No.',
                    'parts.': 'No.',
                    'parts[2': 'No.',
                    'parts.2.': 'No.',
                },
                'parts',
            ),
        ).toEqual({});
    });

    it('reads a path that holds characters a pattern would read', () => {
        expect(
            rowErrorsFromPaths(
                { 'job.parts.0.qty': 'Too many.', 'jobXparts.0.qty': 'No.' },
                'job.parts',
            ),
        ).toEqual({ 0: { fields: { qty: 'Too many.' } } });
    });

    it.each(['constructor', 'toString', '__proto__'])(
        'keeps a field named %s, which an inherited member must not hide',
        (name) => {
            const read = rowErrorsFromPaths({ [`parts.0.${name}`]: 'Pick one.' }, 'parts');
            const fields = read[0]!.fields!;
            expect(Object.hasOwn(fields, name)).toBe(true);
            expect(Object.getOwnPropertyDescriptor(fields, name)!.value).toBe('Pick one.');
            expect(Object.keys(fields)).toEqual([name]);
            expect(Object.getPrototypeOf(fields)).toBe(Object.prototype);
        },
    );
});
