import { REPEATABLE_ROWS_LABELS, formatLabel } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Input } from '../input';
import { formatKeyValue, keyValueEmpty, parseKeyValue } from './keyValue';
import { RepeatableRows, type RepeatableRowsProps } from './RepeatableRows';
import type { KeyValueRow } from './types';

export type KeyValueRowsProps = Omit<
    RepeatableRowsProps<KeyValueRow>,
    // Server messages, a row key, a details line and the move buttons are `RepeatableRows`' alone.
    | 'create'
    | 'columns'
    | 'parse'
    | 'format'
    | 'renderRow'
    | 'errors'
    | 'rowKey'
    | 'renderDetails'
    | 'moveButtons'
> & {
    /** The first column's heading; the label contract's "Name" when not given. */
    keyLabel?: string;
    /** The second column's heading; the label contract's "Value" when not given. */
    valueLabel?: string;
    /** Adds the `name=value` text view. */
    textView?: boolean;
};

const create = (): KeyValueRow => ({ key: '', value: '' });

/**
 * Name and value pairs, the built-in row of `RepeatableRows`: two fields per row, a row named
 * "name=value", and a row with both fields blank left out of the value unless `keepEmpty`.
 * `textView` adds the text view, one `name=value` row per line, split at the first `=`; a line
 * without one is refused with its number. Duplicate names are the caller's to refuse through
 * `validate`.
 */
export function KeyValueRows({
    keyLabel,
    valueLabel,
    textView = false,
    rowLabel,
    isEmpty,
    disabled = false,
    ...rest
}: KeyValueRowsProps) {
    const labels = useFamilyLabels(REPEATABLE_ROWS_LABELS);
    const columns = [
        { key: 'key', label: keyLabel ?? labels.keyValueRowsKey },
        { key: 'value', label: valueLabel ?? labels.keyValueRowsValue },
    ];
    const name = (row: KeyValueRow, index: number) =>
        rowLabel ? rowLabel(row, index) : keyValueEmpty(row) ? '' : `${row.key}=${row.value}`;
    const parse = (text: string) =>
        parseKeyValue(text, (line) => formatLabel(labels.keyValueRowsLineError, { line }));
    return (
        <RepeatableRows<KeyValueRow>
            {...rest}
            create={create}
            columns={columns}
            rowLabel={name}
            isEmpty={isEmpty ?? keyValueEmpty}
            parse={textView ? parse : undefined}
            format={textView ? formatKeyValue : undefined}
            disabled={disabled}
            renderRow={(row, { update, field }) => (
                <>
                    <Input
                        {...field('key')}
                        value={row.key}
                        disabled={disabled}
                        onValueChange={(key) => update({ ...row, key })}
                    />
                    <Input
                        {...field('value')}
                        value={row.value}
                        disabled={disabled}
                        onValueChange={(value) => update({ ...row, value })}
                    />
                </>
            )}
        />
    );
}
