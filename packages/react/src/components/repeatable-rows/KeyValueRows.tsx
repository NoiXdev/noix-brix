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
    /**
     * Draws the values as password fields. A row is named by its name alone, `rowLabel` is given the
     * row with an empty value, and there is no text view, whatever `textView` and `view` say.
     * `defaultText` is not read then.
     */
    maskValues?: boolean;
};

const create = (): KeyValueRow => ({ key: '', value: '' });

/**
 * Name and value pairs, the built-in row of `RepeatableRows`: two fields per row, a row named
 * "name=value", and a row with both fields blank left out of the value unless `keepEmpty`.
 * `textView` adds the text view, one `name=value` row per line, split at the first `=`; a line
 * without one is refused with its number. Duplicate names are the caller's to refuse through
 * `validate`.
 *
 * `maskValues` is for values that must not show on a screen: each is a password field the browser is
 * asked neither to fill in nor to keep (`autocomplete="new-password"`, which a browser or a password
 * manager may still pass over), a row is named by its name alone, `rowLabel` is given an empty value,
 * and there is no text view. No value is then in a name, an announcement or the page's text; what
 * `validate` and `canRemove` say is the caller's own wording.
 */
export function KeyValueRows({
    keyLabel,
    valueLabel,
    textView = false,
    maskValues = false,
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
    const hasText = textView && !maskValues;
    const name = (row: KeyValueRow, index: number) => {
        if (rowLabel) return rowLabel(maskValues ? { ...row, value: '' } : row, index);
        if (maskValues) return row.key.trim();
        return keyValueEmpty(row) ? '' : `${row.key}=${row.value}`;
    };
    const parse = (text: string) =>
        parseKeyValue(text, (line) => formatLabel(labels.keyValueRowsLineError, { line }));
    return (
        <RepeatableRows<KeyValueRow>
            {...rest}
            create={create}
            columns={columns}
            rowLabel={name}
            isEmpty={isEmpty ?? keyValueEmpty}
            parse={hasText ? parse : undefined}
            format={hasText ? formatKeyValue : undefined}
            disabled={disabled}
            renderRow={(row, { update, field }) => (
                <>
                    <Input
                        {...field('key')}
                        {...(maskValues ? { autoComplete: 'off' } : {})}
                        value={row.key}
                        disabled={disabled}
                        onValueChange={(key) => update({ ...row, key })}
                    />
                    <Input
                        {...field('value')}
                        {...(maskValues ? { type: 'password', autoComplete: 'new-password' } : {})}
                        value={row.value}
                        disabled={disabled}
                        onValueChange={(value) => update({ ...row, value })}
                    />
                </>
            )}
        />
    );
}
