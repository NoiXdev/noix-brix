import { h, type FunctionalComponent } from 'vue';

/**
 * Four glyphs for the menu demos (open, edit, duplicate, remove), drawn on the 24 grid with the
 * current ink. The package's own icons are private to it, so a page draws its own, as a consumer
 * would hand its own icon set to an action's `icon`.
 */
function glyph(paths: string[]): FunctionalComponent {
    return () =>
        h(
            'svg',
            {
                viewBox: '0 0 24 24',
                fill: 'none',
                stroke: 'currentColor',
                'stroke-width': 2,
                'stroke-linecap': 'round',
                'stroke-linejoin': 'round',
            },
            paths.map((d) => h('path', { d })),
        );
}

export const OpenGlyph = glyph(['M5 12h14', 'M13 6l6 6-6 6']);
export const EditGlyph = glyph(['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z']);
export const DuplicateGlyph = glyph([
    'M8 8h12v12H8z',
    'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2',
]);
export const RemoveGlyph = glyph([
    'M3 6h18',
    'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6',
    'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2',
]);
