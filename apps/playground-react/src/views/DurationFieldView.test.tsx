import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DurationFieldView } from './DurationFieldView';

afterEach(cleanup);

describe('the duration field page', () => {
    it('renders its sections', () => {
        const { container } = render(<DurationFieldView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Refused and rounded');
        expect(text).toContain('A duration in a form');
        expect(text).toContain('Labour time: 90 minutes');
    });

    it('writes a typed duration and hands a refusal to its form field', () => {
        const { container } = render(<DurationFieldView />);
        const labour = container.querySelector('input')!;
        expect(labour.value).toBe('1:30');
        act(() => {
            fireEvent.focus(labour);
            fireEvent.change(labour, { target: { value: '2h 15m' } });
            fireEvent.blur(labour);
        });
        expect(labour.value).toBe('2:15');
        expect(container.textContent).toContain('Labour time: 135 minutes');
        act(() => {
            fireEvent.focus(labour);
            fireEvent.change(labour, { target: { value: 'soon' } });
            fireEvent.blur(labour);
        });
        expect(container.textContent).toContain('Type a duration such as 1:30, 1,5 or 90m.');
        expect(labour.getAttribute('aria-invalid')).toBe('true');
    });
});
