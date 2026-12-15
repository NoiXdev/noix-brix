import { QR_CODE_LABELS } from '@noix-dev/brix-core';
import { type ComponentProps, useEffect, useMemo, useState } from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { CircleAlertIcon, FileTextIcon } from '../icon';
import { type Generator, loadGenerator } from './loadGenerator';
import {
    QR_GLYPH,
    QR_INK,
    QR_MESSAGE_PLATE,
    QR_MESSAGE_THEMED,
    QR_PLATE_CLASS,
    QR_SKELETON_PLATE,
    QR_SKELETON_THEMED,
    QR_SR_ONLY_PLATE,
    QR_SR_ONLY_THEMED,
    QR_SVG,
    QR_THEMED_CLASS,
} from './qrClasses';
import { qrModule, qrPath } from './qrGeometry';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type QrCodeProps = Omit<ComponentProps<'span'>, 'children' | 'placeholder'> & {
    /** What the code encodes. Never written into the document. */
    value: string;
    /** The code's accessible name: what it is for ("Code for the sign-in app"). */
    label: string;
    /** The plate's outer size in CSS pixels, quiet zone included. */
    size?: 128 | 160 | 200;
    /** The error correction level. */
    level?: 'L' | 'M' | 'Q' | 'H';
    /** Where loading and cannot-draw are drawn: on the white plate, or on a themed ground. */
    placeholder?: 'plate' | 'themed';
};

type Drawing = { state: 'loading' | 'too-long' | 'failed' } | { state: 'drawn'; path: string };

/**
 * A QR code: near-black modules on a white plate in every theme and both modes, because a scanner
 * reads dark on light and many cannot read the inverse. The plate is the quiet zone, four modules
 * at least on every side, rounded at the theme's radius with a card's hairline edge; `size` is
 * its outer size in CSS pixels (128, 160 or 200), and each module is a whole number of pixels.
 *
 * `value` is what is encoded, and it is never written into the document; `label` names the code
 * for a screen reader and says what it is for, never what it holds. `level` is the error
 * correction level.
 *
 * The generator is an optional peer, loaded with `import()` in an effect, so a server render
 * draws the loading state. Loading shows while the generator is on its way and while `value` is
 * empty, so a caller still fetching the value can render the part at once. A value too long to
 * draw at the size, and a generator that could not be loaded or failed, show a short sentence and
 * a glyph in place of the code, with no live region: the caller announces if it must.
 * `placeholder` says where those states are drawn: on the white plate (`plate`, the default) or
 * on a ground in the theme's roles (`themed`), which the plate replaces once the code is drawn.
 * Attributes and `className` land on the root; it has no events of its own.
 */
export function QrCode({
    value,
    label,
    size = 160,
    level = 'M',
    placeholder = 'plate',
    className,
    style,
    ...rest
}: QrCodeProps) {
    const labels = useFamilyLabels(QR_CODE_LABELS);
    const [generator, setGenerator] = useState<Generator | null>(null);
    const [failed, setFailed] = useState(false);

    // A code whose `label` is empty or blank has no name: its `role="img"` says nothing. Said once
    // per mount in development, as `RadioGroup` says a missing name, and never with the value in it.
    const named = label.trim() !== '';
    useEffect(() => {
        if (named || process.env.NODE_ENV === 'production') return;
        console.warn(
            'Warning: `QrCode` has no accessible name.\n\n' +
                'Give it a `label` that says what the code is for.',
        );
        // Once per mount, as the Vue family's `onMounted`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        let live = true;
        loadGenerator().then(
            (loaded) => {
                if (live) setGenerator(() => loaded);
            },
            () => {
                if (live) setFailed(true);
            },
        );
        return () => {
            live = false;
        };
    }, []);

    // Computed in render once the generator is in: a new value or level re-encodes on the same
    // render, so no svg of the previous value is ever shown beside a new state.
    const drawing = useMemo<Drawing>(() => {
        if (value === '') return { state: 'loading' };
        if (failed) return { state: 'failed' };
        if (generator === null) return { state: 'loading' };
        try {
            const { data } = generator.encode(value, { ecc: level, border: 0 });
            const fit = qrModule(data.length, size);
            if (fit === null) return { state: 'too-long' };
            return { state: 'drawn', path: qrPath(data, fit.module, fit.offset) };
        } catch (error) {
            // Told apart by the error's type, never its message: a message is not an API.
            return { state: error instanceof RangeError ? 'too-long' : 'failed' };
        }
    }, [value, level, size, generator, failed]);

    return (
        <span
            {...rest}
            data-slot="qr-code"
            data-state={drawing.state}
            data-placeholder={placeholder}
            aria-busy={drawing.state === 'loading' ? 'true' : undefined}
            className={cn(
                placeholder === 'plate' || drawing.state === 'drawn'
                    ? QR_PLATE_CLASS
                    : QR_THEMED_CLASS,
                className,
            )}
            style={{ ...style, width: `${size}px`, height: `${size}px` }}
        >
            {drawing.state === 'drawn' ? (
                <svg
                    data-slot="qr-code-svg"
                    role="img"
                    aria-label={label}
                    viewBox={`0 0 ${size} ${size}`}
                    width={size}
                    height={size}
                    className={QR_SVG}
                >
                    <path d={drawing.path} fill={QR_INK} shapeRendering="crispEdges" />
                </svg>
            ) : drawing.state === 'loading' ? (
                <>
                    <span
                        data-slot="qr-code-skeleton"
                        aria-hidden="true"
                        className={placeholder === 'plate' ? QR_SKELETON_PLATE : QR_SKELETON_THEMED}
                    />
                    <span
                        className={placeholder === 'plate' ? QR_SR_ONLY_PLATE : QR_SR_ONLY_THEMED}
                    >
                        {labels.qrCodeLoading}
                    </span>
                </>
            ) : (
                <span
                    data-slot="qr-code-message"
                    className={placeholder === 'plate' ? QR_MESSAGE_PLATE : QR_MESSAGE_THEMED}
                >
                    {drawing.state === 'too-long' ? (
                        <FileTextIcon className={QR_GLYPH} />
                    ) : (
                        <CircleAlertIcon className={QR_GLYPH} />
                    )}
                    {drawing.state === 'too-long' ? labels.qrCodeTooLong : labels.qrCodeFailed}
                </span>
            )}
        </span>
    );
}
