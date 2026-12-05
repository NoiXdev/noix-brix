import { describe, expect, it } from 'vitest';
import * as barrel from './index';

// The barrel is the package's one door. Later tasks extend this list as families land; a name
// that appears here without being added on purpose is a change nobody decided.
describe('the root barrel', () => {
    it('exports exactly the helpers, the labels, the toasts and the ported families at this point', () => {
        expect(Object.keys(barrel).sort()).toEqual([
            'Badge',
            'Button',
            'Card',
            'CardAction',
            'CardContent',
            'CardDescription',
            'CardFooter',
            'CardHeader',
            'CardTitle',
            'Keycap',
            'UiLabelsProvider',
            'badgeVariants',
            'buttonVariants',
            'cardTitleVariants',
            'cn',
            'toneClasses',
            'useToasts',
            'useUiLabels',
        ]);
    });
});
