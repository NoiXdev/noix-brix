import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { Checkbox } from '../checkbox';
import type { DrawnLink } from '../../lib/linkDoor';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import type { LinkNavigate } from '../../lib/linkPress';
import type { RowMenuAction } from '../row-actions/rowAction';
import { Tooltip } from '../tooltip';
import {
    TILE,
    TILE_CELL,
    TILE_CHOSEN,
    TILE_CURRENT,
    TILE_DRAGGED,
    TILE_DROP,
    TILE_FOOT,
    TILE_HOVER,
    TILE_LINK,
    TILE_MENU,
    TILE_OPENS,
    TILE_PICTURE,
    TILE_PLATE,
    TILE_PREVIEW,
    TILE_SECONDARY,
    TILE_SECONDARY_DROP,
    TILE_TEXT,
    TILE_TITLE,
} from './tileGridClasses';

export type TileGridTileProps = {
    /** The tile's key as text, which the grid finds it by. */
    tileKey: string;
    /** The prefix of the ids of its words. */
    id: string;
    /** The tile's place in the whole list, from 1. */
    place: number;
    stop: boolean;
    current: boolean;
    /** `null` where nothing can be chosen. */
    chosen: boolean | null;
    /** Whether this tile may be chosen. */
    choosable: boolean;
    boxLabel: string;
    opens: boolean;
    marked: boolean;
    dragged: boolean;
    draggable: boolean;
    preview: ReactNode;
    previewStyle: CSSProperties;
    title: ReactNode;
    /** `undefined` where no tile has a second line. */
    secondary: ReactNode | undefined;
    link: DrawnLink | null;
    actions: RowMenuAction[];
    menuLabel: string;
    menuOpen: boolean;
    menuPoint: RowMenuPoint | null;
    onMenuOpenChange: (open: boolean) => void;
    onMenuPointChange: (point: RowMenuPoint | null) => void;
    /** The tile's element, for the menu to hand the focus back to. */
    self: () => HTMLElement | null;
    onNavigate?: LinkNavigate;
    /** The whole title, while it is cut short. */
    cut: string | null;
};

/**
 * One tile of a `TileGrid`: a grid row with one cell that holds the picture, the box on its plate,
 * the words and the menu button. Private to the family: every press, key and drag on it is the
 * grid's, which finds the tile by `data-tile-key`. None of its controls is a tab stop; the tile is.
 */
export function TileGridTile({
    tileKey,
    id,
    place,
    stop,
    current,
    chosen,
    choosable,
    boxLabel,
    opens,
    marked,
    dragged,
    draggable,
    preview,
    previewStyle,
    title,
    secondary,
    link,
    actions,
    menuLabel,
    menuOpen,
    menuPoint,
    onMenuOpenChange,
    onMenuPointChange,
    self,
    onNavigate,
    cut,
}: TileGridTileProps) {
    const Link = link?.as ?? 'a';
    const secondaryShown = secondary !== undefined && hasContent(secondary);
    return (
        <Tooltip
            as="description"
            disabled={cut === null || menuOpen}
            content={cut}
            trigger={
                <div
                    role="row"
                    data-slot="tile-grid-tile"
                    data-tile-key={tileKey}
                    data-state={chosen === true ? 'selected' : undefined}
                    data-menu-open={menuOpen ? '' : undefined}
                    data-drop={marked ? '' : undefined}
                    tabIndex={stop ? 0 : -1}
                    aria-rowindex={place}
                    aria-selected={chosen === null || !choosable ? undefined : chosen}
                    aria-current={current ? 'true' : undefined}
                    aria-labelledby={secondaryShown ? `${id}-title ${id}-second` : `${id}-title`}
                    draggable={draggable || undefined}
                    className={cn(
                        TILE,
                        TILE_HOVER,
                        opens && TILE_OPENS,
                        chosen === true && TILE_CHOSEN,
                        current && TILE_CURRENT,
                        marked && TILE_DROP,
                        dragged && TILE_DRAGGED,
                    )}
                >
                    <div role="gridcell" data-slot="tile-grid-cell" className={TILE_CELL}>
                        <div className={TILE_PICTURE}>
                            <div
                                data-slot="tile-grid-preview"
                                className={TILE_PREVIEW}
                                style={previewStyle}
                            >
                                {preview}
                            </div>
                            {chosen !== null && (
                                <label
                                    data-slot="tile-grid-plate"
                                    data-selection-cell=""
                                    className={TILE_PLATE}
                                >
                                    <Checkbox
                                        tabIndex={-1}
                                        value={chosen}
                                        disabled={!choosable}
                                        aria-label={boxLabel}
                                    />
                                </label>
                            )}
                        </div>
                        <div data-slot="tile-grid-foot" className={TILE_FOOT}>
                            <div className={TILE_TEXT}>
                                {link === null ? (
                                    <span
                                        id={`${id}-title`}
                                        data-slot="tile-grid-title"
                                        className={TILE_TITLE}
                                    >
                                        {title}
                                    </span>
                                ) : (
                                    <Link
                                        {...link.props}
                                        id={`${id}-title`}
                                        tabIndex={-1}
                                        draggable={draggable ? false : undefined}
                                        data-slot="tile-grid-title"
                                        className={cn(TILE_TITLE, TILE_LINK)}
                                        onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                                            link.follow(event);
                                        }}
                                    >
                                        {title}
                                    </Link>
                                )}
                                {secondary !== undefined && (
                                    <span
                                        id={`${id}-second`}
                                        data-slot="tile-grid-secondary"
                                        className={cn(
                                            TILE_SECONDARY,
                                            marked && TILE_SECONDARY_DROP,
                                        )}
                                    >
                                        {secondary}
                                    </span>
                                )}
                            </div>
                            {actions.length > 0 && (
                                <span data-actions-cell="" className="contents">
                                    <RowActionsMenu
                                        actions={actions}
                                        menuLabel={menuLabel}
                                        open={menuOpen}
                                        onOpenChange={onMenuOpenChange}
                                        point={menuPoint}
                                        onPointChange={onMenuPointChange}
                                        returnFocus={self}
                                        onNavigate={onNavigate}
                                        trigger={
                                            <button
                                                type="button"
                                                tabIndex={-1}
                                                data-slot="tile-grid-menu"
                                                aria-label={menuLabel}
                                                className={TILE_MENU}
                                            >
                                                ⋮
                                            </button>
                                        }
                                    />
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            }
        />
    );
}
