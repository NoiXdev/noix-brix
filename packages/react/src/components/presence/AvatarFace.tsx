import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from 'react';
import { cn } from '../../lib/cn';
import { AVATAR_FACE, AVATAR_PICTURE } from './presenceClasses';

type AvatarFaceProps = Omit<ComponentPropsWithoutRef<'span'>, 'children'> & {
    /** The letters drawn when there is no picture, or when it fails. */
    initials: string;
    /** The picture. Null, undefined or empty all mean "no picture". */
    src?: string | null;
};

/**
 * The round face the presence family draws in three places: an `Avatar`, a face of an
 * `AvatarGroup` and the face form of a `PresenceChip`. Private: not exported, and it carries no
 * name of its own, because each of the three says who it is in its own way.
 *
 * The initials are always drawn and the picture is laid over them, so a picture that fails to load
 * is taken away and leaves the initials, never a broken frame. A failure that happened before the
 * component was mounted (a server render whose picture failed before hydration) is read on mount
 * from the image itself. A new `src` tries again.
 *
 * The caller's props are spread after the face's own `data-slot`, so the chip can name its face
 * `presence-chip-face`, as the Vue family's attributes fall through onto it.
 */
export function AvatarFace({ initials, src, className, ...rest }: AvatarFaceProps) {
    const [failed, setFailed] = useState(false);
    const [seen, setSeen] = useState(src);
    if (src !== seen) {
        // A new `src` tries again, a source that failed before it included (as the Vue twin does).
        setSeen(src);
        setFailed(false);
    }
    const image = useRef<HTMLImageElement>(null);
    const picture = typeof src === 'string' && src !== '' && !failed ? src : null;

    useEffect(() => {
        const element = image.current;
        if (
            element &&
            element.complete &&
            element.naturalWidth === 0 &&
            element.currentSrc !== ''
        ) {
            setFailed(true);
        }
    }, []);

    return (
        <span data-slot="avatar-face" {...rest} className={cn(AVATAR_FACE, className)}>
            <span data-slot="avatar-initials" aria-hidden="true">
                {initials}
            </span>
            {picture ? (
                <img
                    ref={image}
                    data-slot="avatar-picture"
                    src={picture}
                    alt=""
                    className={AVATAR_PICTURE}
                    onError={() => setFailed(true)}
                />
            ) : null}
        </span>
    );
}
