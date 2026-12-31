/**
 * Whether a press on a field row's own ground is on the room around its control and its label
 * rather than beside the label's words: within their two outer edges, in either reading
 * direction, and, with a line under the label, not below it. `CheckboxField` and a leading
 * `SwitchField` forward only such a press.
 */
export function aroundLabel(
    event: { clientX: number; clientY: number },
    control: HTMLElement,
    label: HTMLElement,
): boolean {
    const box = control.getBoundingClientRect();
    const words = label.getBoundingClientRect();
    return (
        event.clientX >= Math.min(box.left, words.left) &&
        event.clientX <= Math.max(box.right, words.right) &&
        (label.nextElementSibling === null || event.clientY <= words.bottom)
    );
}
