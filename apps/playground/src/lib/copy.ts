/**
 * The page copy on this site names classes, props and tokens constantly, and it was
 * written with Markdown's backticks around them — which a Vue template renders as literal
 * backticks, so the one site meant to show the design system's craft was printing
 * `like this` in the middle of its own sentences.
 *
 * Rather than strip the backticks from every note, the two demo components split on them.
 * No `v-html` anywhere: the runs are rendered as ordinary nodes, so nothing in the copy
 * can become markup.
 */

export interface CopyRun {
    text: string;
    /** True for the runs that were between backticks. */
    code: boolean;
}

/**
 * Split copy into plain and code runs. Every odd-numbered piece was inside a pair of
 * backticks; an unpaired one therefore opens a code run that simply reaches the end of the
 * string, which is the forgiving reading and never loses a character.
 */
export function copyRuns(text: string): CopyRun[] {
    return text.split('`').map((part, index) => ({ text: part, code: index % 2 === 1 }));
}
