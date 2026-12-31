import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import TileGridTile from './TileGridTile.vue';

function draw(given: Partial<InstanceType<typeof TileGridTile>['$props']> = {}): HTMLElement {
    const wrapper = mount(TileGridTile, {
        props: {
            tileKey: 's1',
            id: 't1',
            place: 4,
            stop: true,
            current: false,
            chosen: false,
            choosable: true,
            boxLabel: 'Select Bell',
            opens: true,
            marked: false,
            dragged: false,
            draggable: false,
            previewStyle: {},
            second: true,
            secondShown: true,
            link: null,
            actions: [],
            menuLabel: 'Actions for Bell',
            menuOpen: false,
            menuPoint: null,
            self: () => null,
            cut: null,
            ...given,
        },
        slots: { title: () => 'Bell', secondary: () => '1 MB' },
    });
    return wrapper.find<HTMLElement>('[data-slot="tile-grid-tile"]').element;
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
    const tile = draw({ secondShown: false });
    expect(tile.getAttribute('aria-labelledby')).toBe('t1-title');
    expect(tile.querySelector('[data-slot="tile-grid-secondary"]')).not.toBeNull();
});

it('draws its second line in the full ink while it takes a drag', () => {
    const second = (tile: HTMLElement) =>
        tile.querySelector('[data-slot="tile-grid-secondary"]')!.className.split(' ');
    expect(second(draw())).toContain('text-muted-foreground');
    expect(second(draw({ marked: true }))).toContain('text-foreground');
    expect(second(draw({ marked: true }))).not.toContain('text-muted-foreground');
});
