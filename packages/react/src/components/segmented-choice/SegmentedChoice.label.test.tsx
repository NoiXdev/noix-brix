import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SegmentedChoice } from './SegmentedChoice';
import type { SegmentedOption } from './segmentedOption';

afterEach(cleanup);

const options: SegmentedOption[] = [
    { value: 'own', label: 'Own bench' },
    {
        value: 'group',
        label: (
            <>
                Group rear_
                <wbr />
                wheel_
                <wbr />
                team
            </>
        ),
    },
    { value: 'all', label: <svg aria-hidden="true" />, ariaLabel: 'Everyone' },
];

describe('SegmentedChoice element labels', () => {
    it('draws an element, which names the option by its words', () => {
        const onValueChange = vi.fn();
        const { getByRole } = render(
            <SegmentedChoice
                value="own"
                options={options}
                groupLabel="Visibility"
                onValueChange={onValueChange}
            />,
        );
        const group = getByRole('radio', { name: 'Group rear_wheel_team' });
        expect(group.querySelectorAll('wbr')).toHaveLength(2);
        expect(group.hasAttribute('aria-label')).toBe(false);
        fireEvent.click(group);
        expect(onValueChange).toHaveBeenCalledWith('group');
    });

    it('takes a string name for an element without words', () => {
        const { getByRole } = render(
            <SegmentedChoice value="own" options={options} groupLabel="Visibility" />,
        );
        expect(getByRole('radio', { name: 'Everyone' }).querySelector('svg')).not.toBeNull();
    });

    it('draws a plain label as it did', () => {
        const { getByRole } = render(
            <SegmentedChoice value="own" options={options} groupLabel="Visibility" />,
        );
        const own = getByRole('radio', { name: 'Own bench' });
        expect(own.innerHTML).toBe('Own bench');
        expect(own.hasAttribute('aria-label')).toBe(false);
    });
});
