// Comment text is prose. Both the facts walk and the class reader strip it before they look
// for anything, so a comment saying "not bg-white" or naming a path is never a binding.

/** `//` and block comments of a script. A `://` (a URL) is left alone. */
export function stripComments(source) {
    return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

/** Script comments and the `<!-- -->` of a template. */
export const withoutComments = (source) => stripComments(source).replace(/<!--[\s\S]*?-->/g, ' ');
