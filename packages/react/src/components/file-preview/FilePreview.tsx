import { useEffect, useState, type ComponentProps } from 'react';
import { cn } from '../../lib/cn';

type FilePreviewProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The picture's address, or `null` while there is none yet. */
    previewUrl: string | null;
    /** Whether there is a file at all; without one nothing is drawn. */
    hasFile?: boolean;
    /**
     * The file just picked. An image is shown at once from an object URL, until
     * `previewUrl` arrives; any file counts as having one.
     */
    file?: File | null;
    /** Circular avatar-style preview (e.g. profile images) instead of the default rectangular thumbnail. */
    round?: boolean;
    /** The picture's alternative text; empty when not given, which marks it decorative. */
    alt?: string;
    /** The words in the pending frame. */
    label?: string;
};

/**
 * The thumbnail of an uploaded file, or a frame saying it is on its way. Presentational:
 * it takes no focus and no input.
 *
 * It renders nothing without a file. With a file and no picture, or a picture that fails to
 * load, it shows the pending frame; a fresh `previewUrl` gets a fresh chance.
 *
 * `file` is the file just picked, before the stored picture exists. When it is an image the
 * thumbnail shows it from an object URL the component makes in an effect; `previewUrl` replaces
 * it as soon as it is given, and while the stored picture fails to load the local one is shown
 * again rather than the pending frame. A `file` that is no image draws the pending frame. The
 * object URL is revoked in that effect's cleanup, so a new file, `null` and unmount each revoke
 * it and StrictMode leaves none behind; it is never revoked while it is shown. Setting `file`
 * counts as having a file, whatever `hasFile` says.
 *
 * Every colour is a role, the picture's well included: the well is what shows through a
 * transparent image, and it is a surface (`muted`) rather than a chequerboard because this
 * component never promised to show transparency, only to hold a place.
 */
export function FilePreview({
    previewUrl,
    hasFile = false,
    file,
    round = false,
    alt = '',
    label = 'Preview is being created…',
    className,
    ...rest
}: FilePreviewProps) {
    // A freshly-signed preview URL can 404 until the async thumbnail job writes
    // it, so an image load failure falls back to the same pending placeholder.
    // The failure belongs to the URL it happened on: when the prop changes, the state is
    // adjusted during that same render, so the old failure is never drawn for the new URL.
    // The URL is kept beside the flag so the render can see that the prop moved on, which a bare
    // boolean cannot say.
    const [state, setState] = useState({ url: previewUrl, errored: false });
    let errored = state.errored;
    if (state.url !== previewUrl) {
        errored = false;
        setState({ url: previewUrl, errored: false });
    }

    // One object URL per image file. The URL is kept beside the file it was made from, so a
    // render for a newer file never draws the previous file's URL, which its cleanup revoked.
    const [local, setLocal] = useState<{ file: File; url: string; errored: boolean } | null>(null);
    useEffect(() => {
        if (!file || !file.type.startsWith('image/')) return;
        const url = URL.createObjectURL(file);
        // The URL is a resource this effect makes and its cleanup revokes, so the effect is
        // where it is put into state: made during render, StrictMode would leak one.
        // eslint-disable-next-line react-hooks/set-state-in-effect -- see the line above
        setLocal({ file, url, errored: false });
        return () => URL.revokeObjectURL(url);
    }, [file]);
    const localUrl = local !== null && local.file === file && !local.errored ? local.url : null;

    const present = hasFile || file != null;
    const storedShown = previewUrl !== null && !errored;
    const shownUrl = storedShown ? previewUrl : localUrl;
    const showImage = shownUrl !== null;
    const showPending = present && !showImage;

    if (!present) return null;

    return (
        <div
            {...rest}
            className={cn(
                'bg-muted relative shrink-0 overflow-hidden',
                round ? 'h-20 w-20 rounded-full' : 'h-40 w-[120px] rounded-lg',
                className,
            )}
        >
            {showImage ? (
                <img
                    src={shownUrl}
                    alt={alt}
                    className="h-full w-full object-cover"
                    onError={() => {
                        if (storedShown) setState({ url: previewUrl, errored: true });
                        else if (local !== null) setLocal({ ...local, errored: true });
                    }}
                />
            ) : showPending ? (
                <div className="text-muted-foreground border-muted-foreground flex h-full w-full flex-col items-center justify-center gap-2.5 border border-dashed px-2 text-center text-[11px]">
                    <span className="border-border border-t-primary h-6 w-6 animate-spin rounded-full border-2 motion-reduce:animate-none" />
                    <span>{label}</span>
                </div>
            ) : null}
        </div>
    );
}
