import { onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { latchedModel } from './latchedModel';

/** What a field's reader made of a text: a value with the text to show for it, or a refusal. */
export type FieldReading =
    { value: string; shown: string; note: string | null } | { refusal: string };

interface ReadFieldOptions {
    /** The text input, which carries a refusal as its custom validity. */
    inputEl: Ref<HTMLInputElement | null>;
    /** The hidden input that posts the value, where there is one. */
    hiddenEl: Ref<HTMLInputElement | null>;
    /** The parent's value, or `undefined` while the field keeps its own. */
    given: () => string | undefined;
    /** The text shown for a value the parent gives. */
    write: (value: string) => string;
    /** Reads a typed text, which is not blank. */
    read: (text: string) => FieldReading;
    /** Whether an edit is taken at all. */
    readOnly: () => boolean;
    /** Says a new value. */
    onValue: (value: string) => void;
    /** Says a refusal's message, and `null` when it is gone. */
    onRefusal: (message: string | null) => void;
}

/**
 * The state of a text field whose text is read when the field is left. The value is one clean text,
 * and empty while the typed text cannot be read: that text then stays, with its message. Only an
 * edit writes, so passing through the field changes nothing. The parent's echo of the field's own
 * last write keeps the text, the note and the refusal; any other value from the parent replaces
 * them. Private to the package.
 */
export function useReadField(options: ReadFieldOptions) {
    const model = latchedModel<string>(options.given, '');
    const { inputEl, hiddenEl } = options;
    const text = ref(options.write(model.current.value ?? ''));
    const dirty = ref(false);
    const note = ref<string | null>(null);
    const refusal = ref<string | null>(null);
    let lastWritten: string | null = null;

    watch(
        () => model.current.value ?? '',
        (value) => {
            const echo = value === lastWritten;
            lastWritten = null;
            if (echo) return;
            show(value);
        },
    );
    onBeforeUnmount(() => {
        if (refusal.value !== null) options.onRefusal(null);
    });

    function show(value: string): void {
        dirty.value = false;
        note.value = null;
        refuse(null);
        text.value = options.write(value);
        if (hiddenEl.value) hiddenEl.value.value = value;
    }

    function refuse(message: string | null): void {
        // Set at once, not after a render: the submit an Enter starts reads it in the same task.
        inputEl.value?.setCustomValidity(message ?? '');
        if (refusal.value === message) return;
        refusal.value = message;
        options.onRefusal(message);
    }

    function setValue(value: string): void {
        if ((model.current.value ?? '') === value) return;
        lastWritten = value;
        model.set(value);
        if (hiddenEl.value) hiddenEl.value.value = value;
        options.onValue(value);
    }

    /** Takes a text as typed: nothing is read before `commit`. */
    function type(next: string): void {
        text.value = next;
        dirty.value = true;
        note.value = null;
        refuse(null);
    }

    /** Reads the text and writes its value, or refuses it. */
    function take(next: string): void {
        if (options.readOnly()) return;
        text.value = next;
        if (next.trim() === '') {
            dirty.value = false;
            note.value = null;
            text.value = '';
            refuse(null);
            setValue('');
            return;
        }
        const reading = options.read(next);
        if ('refusal' in reading) {
            // Still an edit: the next blur reads it again.
            dirty.value = true;
            note.value = null;
            refuse(reading.refusal);
            setValue('');
            return;
        }
        dirty.value = false;
        refuse(null);
        note.value = reading.note;
        text.value = reading.shown;
        setValue(reading.value);
    }

    return {
        /** The value, `''` while there is none. */
        value: model.current as Readonly<Ref<string | undefined>>,
        text: text as Readonly<Ref<string>>,
        /** Whether the text was typed in since it was last written. */
        dirty: dirty as Readonly<Ref<boolean>>,
        note: note as Readonly<Ref<string | null>>,
        refusal: refusal as Readonly<Ref<string | null>>,
        type,
        take,
        /** Reads the text if it was typed in since it was last written. */
        commit: () => {
            if (dirty.value) take(text.value);
        },
    };
}
