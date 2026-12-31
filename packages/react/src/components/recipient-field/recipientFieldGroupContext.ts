import type { Recipient } from '@noix-dev/brix-core';
import { createContext, useContext, type Context, type PointerEvent } from 'react';

/** What a field that joins a group tells it, read live through getters. */
export interface RecipientFieldGroupEntry {
    /** The field's own id in the group. */
    id: string;
    /** Its name in an announcement: its `listLabel`. */
    label(): string;
    /** Its recipients as the caller has them now. */
    value(): readonly Recipient[];
    /** Its box, which a dragged chip is dropped on. */
    box(): HTMLElement | null;
    /** Its chips' list items, in order. */
    chips(): HTMLElement[];
    /** Whether it takes a recipient moved in: not disabled, read only, full or busy. */
    takes(): boolean;
    /** Whether a recipient may be moved out of it: not disabled, read only or busy. */
    gives(): boolean;
    /**
     * Whether it is busy: its commit waits, or a removal after a move waits for it. While any field
     * of the group is busy, no move starts.
     */
    busy(): boolean;
    /**
     * Adds a recipient moved in from another field, at `at` (the end when `undefined`), saying
     * `said` once it is reported, and calls `moved` then; answers what the field's machine does.
     */
    take(
        recipient: Recipient,
        at: number | undefined,
        said: string,
        moved: () => void,
    ): 'added' | 'pending' | false;
    /**
     * Removes the recipient at `index` after it moved, saying nothing, since the target said it.
     * A field busy with its own commit removes it once that is over; a refused removal is said.
     */
    give(index: number): void;
    /** Focuses the remove button of the chip whose key is `key`, once it is drawn. */
    focusChip(key: string): void;
}

/**
 * What a `RecipientFieldGroup` gives the fields in it: the one pointer drag they share, what each
 * draws of it, and the key move. Private: not exported from the package.
 */
export interface RecipientFieldGroupContext {
    /** Joins a field; returns the function that leaves. */
    register(entry: RecipientFieldGroupEntry): () => void;
    /** A chip's `pointerdown`: starts a press that becomes a drag after a little travel. */
    press(event: PointerEvent<HTMLElement>, field: string, key: string): void;
    /**
     * Moves the recipient at `index` of `field` to the end of the previous (`-1`) or next (`1`)
     * field that takes it. Answers whether a move was asked for.
     */
    moveBy(field: string, index: number, direction: 1 | -1): boolean;
    /** Whether a pointer drags the chip with `key` out of `field`: it stays as a ghost. */
    ghostIn(field: string, key: string): boolean;
    /** Whether a dragged chip would land in `field`: its edge turns `--primary`. */
    targeted(field: string): boolean;
    /** The index among `field`'s chips the drop bar is drawn before, or `null`. */
    barIn(field: string): number | null;
    /** The addresses the group's other fields hold, so that a field adds none of them again. */
    heldElsewhere(field: string): string[];
    /**
     * The first other field, in document order, that holds `recipient`'s address: the recipient as
     * it is there and the field's name. `undefined` when none does.
     */
    holderOf(
        field: string,
        recipient: Recipient,
    ): { recipient: Recipient; label: string } | undefined;
    /** The id of the group's hidden instructions, which every grouped remove button names. */
    instructionsId: string;
}

/**
 * The context a group fills, created once and kept on `globalThis` under a registry symbol, as
 * the label context is (CLAUDE.md, invariant 7): two copies of the package then still meet.
 */
const REGISTRY_KEY = Symbol.for('noix.brix.recipient-field-group.react');

const store = globalThis as unknown as Record<
    symbol,
    Context<RecipientFieldGroupContext | null> | undefined
>;
export const RecipientFieldGroupContextValue: Context<RecipientFieldGroupContext | null> = (store[
    REGISTRY_KEY
] ??= createContext<RecipientFieldGroupContext | null>(null));

/** The nearest group around a field, or `null`. */
export function useRecipientFieldGroup(): RecipientFieldGroupContext | null {
    return useContext(RecipientFieldGroupContextValue);
}
