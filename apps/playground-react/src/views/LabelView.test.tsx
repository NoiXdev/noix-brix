import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LabelView } from './LabelView';

afterEach(cleanup);

describe('the label page', () => {
    it('renders its sections and points each label at its control', () => {
        const { container } = render(<LabelView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Pointing at a control');
        expect(text).toContain('Beside a disabled control');
        expect(text).toContain('A label above a field, and beside a checkbox');

        const labels = container.querySelectorAll<HTMLLabelElement>('label[data-slot="label"]');
        expect(labels.length).toBeGreaterThanOrEqual(5);
        for (const label of labels) {
            expect(document.getElementById(label.htmlFor)).not.toBeNull();
        }
    });
});
