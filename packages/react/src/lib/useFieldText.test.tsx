import { useState, type Ref } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Input } from '../components/input';
import { Textarea } from '../components/textarea';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

type Native = HTMLInputElement | HTMLTextAreaElement;
interface FieldProps {
    ref?: Ref<Native>;
    name?: string;
    value?: string;
    defaultValue?: string;
    onChange?: (event: { target: Native }) => void;
    onBlur?: () => void;
    onValueChange?: (value: string) => void;
    title?: string;
}

/**
 * What a form library that registers its fields does, by hand: it keeps the element from the
 * `ref`, writes its value there, and reads it back on a change. It never gives a `value`.
 */
function createForm(values: Record<string, string>) {
    const fields: Record<string, Native> = {};
    return {
        values,
        register: (name: string) => ({
            name,
            ref: (element: Native | null) => {
                if (element === null || fields[name] === element) return;
                fields[name] = element;
                element.value = values[name] ?? '';
            },
            onChange: (event: { target: Native }) => {
                values[name] = event.target.value;
            },
            onBlur: () => {},
        }),
        set: (name: string, value: string) => {
            values[name] = value;
            fields[name]!.value = value;
        },
    };
}

describe.each([
    ['Input', Input as unknown as (props: FieldProps) => React.ReactElement],
    ['Textarea', Textarea as unknown as (props: FieldProps) => React.ReactElement],
])('%s, its text in the DOM', (_name, Field) => {
    const field = (container: HTMLElement) =>
        container.querySelector<Native>('input, textarea') as Native;

    it('keeps what a registered form writes through the ref, across renders', () => {
        const form = createForm({ customer: 'Ada' });
        function Page() {
            const [count, setCount] = useState(0);
            return (
                <>
                    <button type="button" onClick={() => setCount(count + 1)}>
                        Again
                    </button>
                    <Field {...form.register('customer')} title={`Render ${count}`} />
                </>
            );
        }
        const { container, getByRole } = render(<Page />);
        expect(field(container).value).toBe('Ada');

        act(() => form.set('customer', 'Grace'));
        fireEvent.click(getByRole('button'));
        expect(field(container).title).toBe('Render 1');
        expect(field(container).value).toBe('Grace');

        fireEvent.change(field(container), { target: { value: 'Grace H.' } });
        fireEvent.click(getByRole('button'));
        expect(form.values.customer).toBe('Grace H.');
        expect(field(container).value).toBe('Grace H.');
    });

    it('reports what is typed after a write through the ref, and never the write', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Field defaultValue="Gravel" onValueChange={onValueChange} />);
        field(container).value = 'Road';
        expect(onValueChange).not.toHaveBeenCalled();
        fireEvent.change(field(container), { target: { value: 'Road bike' } });
        expect(onValueChange.mock.calls).toEqual([['Road bike']]);
    });

    it("goes back to its starting text on the form's reset", () => {
        const { container } = render(
            <form>
                <Field defaultValue="Gravel" />
            </form>,
        );
        fireEvent.change(field(container), { target: { value: 'Road' } });
        act(() => container.querySelector('form')!.reset());
        expect(field(container).value).toBe('Gravel');
    });

    it('ignores a later defaultValue, as before', () => {
        const { container, rerender } = render(<Field defaultValue="Gravel" />);
        rerender(<Field defaultValue="Road" />);
        expect(field(container).value).toBe('Gravel');
    });

    it('takes a value that arrives later, and refuses edits the parent refuses from then on', () => {
        // React says of an input, once per page and in development, that it changes sides.
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const { container, rerender } = render(<Field />);
        fireEvent.change(field(container), { target: { value: 'typed' } });
        rerender(<Field value="Ada" />);
        expect(field(container).value).toBe('Ada');
        fireEvent.change(field(container), { target: { value: 'Ada L.' } });
        expect(field(container).value).toBe('Ada');
    });

    it('shows its own text once the parent stops giving a value, with no warning', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { container, rerender } = render(<Field value="Ada" defaultValue="Gravel" />);
        rerender(<Field defaultValue="Gravel" />);
        expect(field(container).value).toBe('Gravel');
        fireEvent.change(field(container), { target: { value: 'Road' } });
        expect(field(container).value).toBe('Road');
        rerender(<Field value="Grace" defaultValue="Gravel" />);
        expect(field(container).value).toBe('Grace');
        expect(error).not.toHaveBeenCalled();
    });

    it('draws the markup of a field that was given the same text', () => {
        for (const text of [undefined, '', 'Gravel']) {
            const own = renderToString(<Field defaultValue={text} />);
            expect(own).toBe(renderToString(<Field value={text ?? ''} />));
            const { container } = render(<Field defaultValue={text} />);
            const { container: given } = render(<Field value={text ?? ''} />);
            expect(container.innerHTML).toBe(given.innerHTML);
        }
    });
});
