import { cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, expect, it } from 'vitest';
import { TileGridTile } from './TileGridTile';

afterEach(cleanup);

function draw(given: Partial<ComponentProps<typeof TileGridTile>> = {}): HTMLElement {
    const { container } = render(
        <TileGridTile
            tileKey="s1"
            id="t1"
            place={4}
            stop
            current={false}
            chosen={false}
            choosable
            boxLabel="Select Bell"
            opens
            marked={false}
            dragged={false}
            draggable={false}
            preview={null}
            previewStyle={{}}
            title="Bell"
            secondary="1 MB"
            link={null}
            actions={[]}
            menuLabel="Actions for Bell"
            menuOpen={false}
            menuPoint={null}
            onMenuOpenChange={() => {}}
            onMenuPointChange={() => {}}
            self={() => null}
            onNavigate={undefined}
            cut={null}
            {...given}
        />,
    );
    return container.querySelector<HTMLElement>('[data-slot="tile-grid-tile"]')!;
}

it('is the one stop, with a box that is none and names the item', () => {
    const tile = draw();
    expect(tile.tabIndex).toBe(0);
    expect(tile.getAttribute('aria-rowindex')).toBe('4');
    const box = tile.querySelector<HTMLElement>('[role="checkbox"]')!;
    expect(box.tabIndex).toBe(-1);
    expect(box.getAttribute('aria-label')).toBe('Select Bell');
    expect(tile.querySelector('[data-slot="tile-grid-menu"]')).toBeNull();
});

it('is named without a second line that says nothing, whose place it keeps', () => {
    const tile = draw({ secondary: null });
    expect(tile.getAttribute('aria-labelledby')).toBe('t1-title');
    expect(tile.querySelector('[data-slot="tile-grid-secondary"]')).not.toBeNull();
});

it('draws its second line in the full ink while it takes a drag', () => {
    const second = (tile: HTMLElement) =>
        tile.querySelector('[data-slot="tile-grid-secondary"]')!.className.split(' ');
    expect(second(draw())).toContain('text-muted-foreground');
    cleanup();
    expect(second(draw({ marked: true }))).toContain('text-foreground');
    expect(second(draw({ marked: true }))).not.toContain('text-muted-foreground');
});
