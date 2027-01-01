import { describe, expect, it } from 'vitest';
import { stepperPosition, type StepperState } from './stepper';

const of = (...states: StepperState[]) => states.map((state) => ({ state }));

describe('stepperPosition', () => {
    it('names the first current step', () => {
        expect(stepperPosition(of('done', 'error', 'current', 'current', 'upcoming'))).toEqual({
            index: 3,
            total: 5,
            state: 'current',
        });
    });

    it('names the first error when no step is current', () => {
        expect(stepperPosition(of('done', 'upcoming', 'error', 'error'))).toEqual({
            index: 3,
            total: 4,
            state: 'error',
        });
    });

    it('names the first upcoming step when none is current or in error', () => {
        expect(stepperPosition(of('done', 'done', 'upcoming', 'upcoming'))).toEqual({
            index: 3,
            total: 4,
            state: 'upcoming',
        });
    });

    it('names the last step when every step is done', () => {
        expect(stepperPosition(of('done', 'done', 'done', 'done', 'done'))).toEqual({
            index: 5,
            total: 5,
            state: 'done',
        });
    });

    it('gives an empty list a position of nothing', () => {
        expect(stepperPosition([])).toEqual({ index: 0, total: 0, state: 'upcoming' });
    });
});
