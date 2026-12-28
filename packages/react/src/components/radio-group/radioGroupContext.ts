import { createContext, useContext } from 'react';
import type { Context, KeyboardEvent } from 'react';

/** What a `Radio` tells the group it sits in, read live through getters. */
export interface RadioItem {
    /** The radio's value. */
    value: () => string;
    /** Whether it cannot be chosen: its own `disabled`, or the whole group's. */
    off: () => boolean;
}

/** What a `RadioGroup` drawn from free content gives the radios inside it. */
export interface RadioGroupContext {
    /** The chosen value, or `undefined` while nothing is chosen. */
    current: string | undefined;
    /** Whether the whole group is disabled. */
    disabled: boolean;
    /** The name a hidden input carries the value under, if the group has one. */
    name: string | undefined;
    /**
     * Whether this radio is the group's one tab stop. Before the group is mounted, when the
     * element is not known yet, it is the radio of the chosen value while that is enabled.
     */
    isStop: (radio: HTMLElement | null, value: string, off: boolean) => boolean;
    /** Chooses a value, as a press on its radio does. */
    choose: (value: string) => void;
    /** The group's keyboard, for a key pressed on one of its radios. */
    keydown: (
        event: KeyboardEvent<HTMLButtonElement>,
        radio: HTMLElement,
        value: string,
        off: boolean,
    ) => void;
    /** Adds a mounted radio; the function it returns takes it out again. */
    register: (radio: HTMLElement, item: RadioItem) => () => void;
    /** A radio's value or state changed: the group looks for its tab stop again. */
    refresh: () => void;
}

/**
 * The context a group fills, created once and kept on `globalThis` under a registry symbol, as
 * the label context is (CLAUDE.md, invariant 7): two copies of the package then still meet.
 */
const REGISTRY_KEY = Symbol.for('noix.brix.radio-group.react');

const store = globalThis as unknown as Record<
    symbol,
    Context<RadioGroupContext | null> | undefined
>;
export const RadioGroupContextValue: Context<RadioGroupContext | null> = (store[REGISTRY_KEY] ??=
    createContext<RadioGroupContext | null>(null));

/** The nearest group around a radio, or `null`. */
export function useRadioGroup(): RadioGroupContext | null {
    return useContext(RadioGroupContextValue);
}
