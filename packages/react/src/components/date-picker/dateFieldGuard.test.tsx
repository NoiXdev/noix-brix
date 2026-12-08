import { DEFAULT_UI_LABELS, type UiLabels } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useEffect, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { provideDateFieldGuard, type DateFieldGuard } from './dateFieldGuard';
import { useDateField } from './useDateField';

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

interface Field {
    setError: (error: boolean) => void;
    input: HTMLInputElement | null;
    reseed: Mock<() => void>;
    readInput: () => HTMLInputElement | null;
    callReseed: () => void;
    exposeSetError: (setError: (error: boolean) => void) => void;
    exposeInput: (el: HTMLInputElement | null) => void;
}

function blank(): Field {
    const field: Field = {
        setError: () => {
            throw new Error('the field has not rendered');
        },
        input: null,
        reseed: vi.fn(),
        readInput: () => field.input,
        callReseed: () => field.reseed(),
        exposeSetError: (setError) => {
            field.setError = setError;
        },
        exposeInput: (el) => {
            field.input = el;
        },
    };
    return field;
}

// One date field as a picker keeps it: an input, and the state `useDateField` hangs around it.
// The field's record is filled from outside the render: the element through its ref, the
// error's setter from an effect.
function FieldView({ field }: { field: Field }) {
    return <FieldParts {...field} />;
}

function FieldParts({ readInput, callReseed, exposeSetError, exposeInput }: Field) {
    const state = useDateField(readInput, callReseed);
    useEffect(() => exposeSetError(state.setError), [exposeSetError, state.setError]);
    return <input ref={exposeInput} />;
}

/** Hands a host's guard and setter out of the render, after it commits. */
function useExposed<T>(value: T, expose: (value: T) => void): void {
    useEffect(() => expose(value), [value, expose]);
}

/** Sets a field's own error, as a commit does, inside an act so the render that follows runs. */
function fail(field: Field, error = true): void {
    act(() => field.setError(error));
}

// A host that provides the guard. The fields render in the order given, which is their
// document order and, on first mount, their registration order.
function renderHost(fields: Field[], labels: Partial<UiLabels> = {}, strict = false) {
    let guard!: DateFieldGuard;
    const exposeGuard = (made: DateFieldGuard) => {
        guard = made;
    };
    function Host() {
        const made = provideDateFieldGuard();
        useExposed(made, exposeGuard);
        return (
            <made.Provider>
                <div>
                    {fields.map((field, i) => (
                        <FieldView key={i} field={field} />
                    ))}
                </div>
            </made.Provider>
        );
    }
    const tree: ReactNode = (
        <UiLabelsProvider labels={labels}>
            <Host />
        </UiLabelsProvider>
    );
    const result = render(strict ? <StrictMode>{tree}</StrictMode> : tree);
    return { ...result, guard: () => guard };
}

describe('dateFieldGuard', () => {
    it('is valid when no field is registered', () => {
        expect(renderHost([]).guard().ensureValid()).toBe(true);
    });

    it('is valid when every registered field is clear', () => {
        expect(renderHost([blank(), blank()]).guard().ensureValid()).toBe(true);
    });

    it('refuses with two fields in error and focuses the first in document order', () => {
        const first = blank();
        const second = blank();
        let guard!: DateFieldGuard;
        let showFirst!: (show: boolean) => void;
        const exposeGuard = (made: DateFieldGuard) => {
            guard = made;
        };
        const exposeShow = (set: (show: boolean) => void) => {
            showFirst = set;
        };
        function Host() {
            const made = provideDateFieldGuard();
            const [shown, setShown] = useState(false);
            useExposed(made, exposeGuard);
            useExposed(setShown, exposeShow);
            // The earlier field mounts second: it registers last but sits first in the
            // document, so registration order and document order disagree.
            return (
                <made.Provider>
                    <div>
                        {shown ? <FieldView field={first} /> : null}
                        <FieldView field={second} />
                    </div>
                </made.Provider>
            );
        }
        render(<Host />);
        act(() => showFirst(true));
        fail(first);
        fail(second);

        expect(guard.ensureValid()).toBe(false);
        expect(document.activeElement).toBe(first.input);
        expect(first.input?.compareDocumentPosition(second.input as Node)).toBe(
            Node.DOCUMENT_POSITION_FOLLOWING,
        );
    });

    it('focuses the field in error when only the later one is', () => {
        const first = blank();
        const second = blank();
        const { guard } = renderHost([first, second]);
        fail(second);

        expect(guard().ensureValid()).toBe(false);
        expect(document.activeElement).toBe(second.input);
    });

    it('reset reseeds every field, and a reseed that drops the error unblocks the guard', () => {
        const first = blank();
        const second = blank();
        const { guard } = renderHost([first, second]);
        fail(first);
        fail(second);
        for (const field of [first, second]) {
            field.reseed.mockImplementation(() => field.setError(false));
        }

        expect(guard().ensureValid()).toBe(false);
        act(() => guard().reset());

        expect(first.reseed).toHaveBeenCalledTimes(1);
        expect(second.reseed).toHaveBeenCalledTimes(1);
        expect(guard().ensureValid()).toBe(true);
    });

    it('stops counting a field once it is removed', () => {
        const field = blank();
        let guard!: DateFieldGuard;
        let show!: (shown: boolean) => void;
        const exposeGuard = (made: DateFieldGuard) => {
            guard = made;
        };
        const exposeShow = (set: (shown: boolean) => void) => {
            show = set;
        };
        function Host() {
            const made = provideDateFieldGuard();
            const [shown, setShown] = useState(true);
            useExposed(made, exposeGuard);
            useExposed(setShown, exposeShow);
            return (
                <made.Provider>
                    <div>{shown ? <FieldView field={field} /> : null}</div>
                </made.Provider>
            );
        }
        render(<Host />);
        fail(field);
        expect(guard.ensureValid()).toBe(false);

        act(() => show(false));

        expect(guard.ensureValid()).toBe(true);
    });

    // StrictMode mounts, unmounts and mounts every effect once more: the registration is an
    // effect with a cleanup, so the field ends up in the guard exactly once.
    it('registers one field once under StrictMode', () => {
        const field = blank();
        const { guard } = renderHost([field], {}, true);
        fail(field);

        expect(guard().ensureValid()).toBe(false);
        act(() => guard().reset());
        expect(field.reseed).toHaveBeenCalledTimes(1);
    });

    it('finds the guard valid once a field in error has unmounted with its host', () => {
        const field = blank();
        const { guard, unmount } = renderHost([field]);
        fail(field);
        const held = guard();
        expect(held.ensureValid()).toBe(false);

        unmount();

        expect(held.ensureValid()).toBe(true);
        held.reset();
        expect(field.reseed).not.toHaveBeenCalled();
    });

    it('counts no field rendered outside its Provider', () => {
        const inside = blank();
        const outside = blank();
        let guard!: DateFieldGuard;
        const exposeGuard = (made: DateFieldGuard) => {
            guard = made;
        };
        function Host() {
            const made = provideDateFieldGuard();
            useExposed(made, exposeGuard);
            return (
                <div>
                    <made.Provider>
                        <FieldView field={inside} />
                    </made.Provider>
                    <FieldView field={outside} />
                </div>
            );
        }
        render(<Host />);
        fail(outside);

        expect(guard.ensureValid()).toBe(true);
        fail(inside);
        expect(guard.ensureValid()).toBe(false);
    });

    it('hands back the same guard and the same Provider on every render, also under StrictMode', () => {
        for (const strict of [false, true]) {
            const seen: DateFieldGuard[] = [];
            const record = (made: DateFieldGuard) => {
                seen.push(made);
            };
            let bump!: () => void;
            const exposeBump = (set: () => void) => {
                bump = set;
            };
            function Host() {
                const made = provideDateFieldGuard();
                const [count, setCount] = useState(0);
                // After every commit, not only when the guard changes: a new guard would show here.
                useEffect(() => record(made));
                useExposed(() => setCount((n) => n + 1), exposeBump);
                return <made.Provider>{count}</made.Provider>;
            }
            const { unmount } = render(
                strict ? (
                    <StrictMode>
                        <Host />
                    </StrictMode>
                ) : (
                    <Host />
                ),
            );
            act(() => bump());
            act(() => bump());

            expect(seen.length).toBeGreaterThan(1);
            expect(new Set(seen).size).toBe(1);
            expect(new Set(seen.map((g) => g.Provider)).size).toBe(1);
            unmount();
        }
    });
});

describe('useDateField', () => {
    it('sets the input validity in the same call when the error turns true, and clears it', () => {
        const field = blank();
        renderHost([field]);
        const spy = vi.spyOn(field.input as HTMLInputElement, 'setCustomValidity');

        // Asserted inside the act, before the render that follows: an Enter that commits invalid
        // text needs the validity in place before the implicit submit.
        act(() => {
            field.setError(true);
            expect(spy).toHaveBeenLastCalledWith(DEFAULT_UI_LABELS.dateInvalid);
            expect(field.input?.validationMessage).toBe(DEFAULT_UI_LABELS.dateInvalid);
        });

        act(() => {
            field.setError(false);
            expect(spy).toHaveBeenLastCalledWith('');
            expect(field.input?.validationMessage).toBe('');
        });
    });

    it('uses the host-provided label for the message', () => {
        const field = blank();
        renderHost([field], { dateInvalid: 'Not a real date' });

        fail(field);

        expect(field.input?.validationMessage).toBe('Not a real date');
    });
});
