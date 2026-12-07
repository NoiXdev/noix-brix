/** What a caller reaches through a template ref on `AutoFillDialog`: its `defineExpose`. */
export interface AutoFillDialogHandle {
    /** Ticks exactly these labels (trimmed, case-insensitive): a retry narrowed to what failed. */
    setTicked: (labels: string[]) => void;
}
