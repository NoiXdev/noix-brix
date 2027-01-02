/**
 * Splits an identifier, a path or a host name into the pieces a line may break between: after each
 * run of `_`, `.`, `-` and `/`. A browser breaks at a space and mostly at a hyphen, and knows no
 * place in `front_wheel_truing_stand`, so a narrow column cuts it in the middle of a word. Draw a
 * `<wbr>` between the pieces: it adds no character, so selected and copied text stays the text.
 *
 * The pieces joined are the text. A text that starts with one of those characters (`.env`) keeps it
 * with its first word, and one without a place to break is one piece.
 */
export function breakText(text: string): string[] {
    return text.match(/[_.\-/]*[^_.\-/]+[_.\-/]*/g) ?? [text];
}
