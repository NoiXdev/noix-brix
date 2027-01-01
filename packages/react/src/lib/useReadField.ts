import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useControllableState } from './useControllableState';

/** What a field's reader made of a text: a value with the text to show for it, or a refusal. */
export type FieldReading =
    { value: string; shown: string; note: string | null } | { refusal: string };

interface ReadFieldOptions {
    /** The parent's value, or `undefined` while the field keeps its own. */
    value: string | undefined;
    /** The value the field starts with while it keeps its own. */
    defaultValue: string;
    /** The text shown for a value the parent gives. */
    write: (value: string) => string;
    /** Reads a typed text, which is not blank. */
    read: (text: string) => FieldReading;
    /** Whether an edit is taken at all. */
    readOnly: boolean;
    /** Says a new value. */
    onValue: ((value: string) => void) | undefined;
    /** Says a refusal's message, and `null` when it is gone. */
    onRefusal: ((message: string | null) => void) | undefined;
}

/**
 * The state of a text field whose text is read when the field is left. The value is one clean text,
 * and empty while the typed text cannot be read: that text then stays, with its message. Only an
 * edit writes, so passing through the field changes nothing. The parent's echo of the field's own
 * last write keeps the text, the note and the refusal; any other value from the parent replaces
 * them. Private to the package.
 */
export function useReadField({
    value,
    defaultValue,
    write,
    read,
    readOnly,
    onValue,
    onRefusal,
}: ReadFieldOptions) {
    const [held, setHeld] = useControllableState<string>({
        value,
        defaultValue,
        onChange: onValue,
        latch: true,
    });
    const current = held ?? '';
    const [text, setText] = useState(() => write(current));
    const [dirty, setDirty] = useState(false);
    const [note, setNote] = useState<string | null>(null);
    const [refusal, setRefusal] = useState<string | null>(null);
    const [lastWritten, setLastWritten] = useState<string | null>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const hiddenRef = useRef<HTMLInputElement>(null);

    // A value the field did not write replaces the text. State derived from a prop, set during
    // render; the refusal's `null` is said in the effect below, never in render.
    const [seen, setSeen] = useState(current);
    const [cleared, setCleared] = useState(0);
    if (seen !== current) {
        setSeen(current);
        setLastWritten(null);
        if (current !== lastWritten) {
            setDirty(false);
            setNote(null);
            setText(write(current));
            if (refusal !== null) {
                setRefusal(null);
                setCleared((count) => count + 1);
            }
        }
    }

    // Read and written in handlers and effects only: two events of one task see one another.
    const live = useRef({ text, dirty });
    const said = useRef<string | null>(null);
    const latest = useRef(onRefusal);
    useLayoutEffect(() => {
        live.current = { text, dirty };
        latest.current = onRefusal;
    });

    const input = () => boxRef.current?.querySelector('input') ?? null;
    function refuse(message: string | null): void {
        // Set at once, not after a render: the submit an Enter starts reads it in the same task.
        input()?.setCustomValidity(message ?? '');
        if (said.current === message) return;
        said.current = message;
        setRefusal(message);
        latest.current?.(message);
    }
    useEffect(() => {
        if (cleared === 0 || said.current === null) return;
        said.current = null;
        boxRef.current?.querySelector('input')?.setCustomValidity('');
        latest.current?.(null);
    }, [cleared]);
    useEffect(
        () => () => {
            if (said.current !== null) latest.current?.(null);
        },
        [],
    );

    function put(next: string, edited: boolean, said: string | null): void {
        live.current = { text: next, dirty: edited };
        setText(next);
        setDirty(edited);
        setNote(said);
    }

    function setValue(next: string): void {
        if (current === next) return;
        setLastWritten(next);
        if (hiddenRef.current) hiddenRef.current.value = next;
        setHeld(next);
    }

    /** Takes a text as typed: nothing is read before `commit`. */
    function type(next: string): void {
        put(next, true, null);
        refuse(null);
    }

    /** Reads the text and writes its value, or refuses it. */
    function take(next: string): void {
        if (readOnly) return;
        if (next.trim() === '') {
            put('', false, null);
            refuse(null);
            setValue('');
            return;
        }
        const reading = read(next);
        if ('refusal' in reading) {
            // Still an edit: the next blur reads it again.
            put(next, true, null);
            refuse(reading.refusal);
            setValue('');
            return;
        }
        put(reading.shown, false, reading.note);
        refuse(null);
        setValue(reading.value);
    }

    /** Reads the text if it was typed in since it was last written. */
    function commit(): void {
        if (live.current.dirty) take(live.current.text);
    }

    return { value: current, text, dirty, note, refusal, boxRef, hiddenRef, type, take, commit };
}
