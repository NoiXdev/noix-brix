import { Button, MenuContent, MenuItem, MenuRoot, MenuTrigger } from '@noix-dev/brix-react';

export function Example() {
    return (
        <MenuRoot>
            <MenuTrigger asChild>
                <Button>Job actions</Button>
            </MenuTrigger>
            <MenuContent>
                <MenuItem>Mark as ready</MenuItem>
                <MenuItem>Order a part</MenuItem>
            </MenuContent>
        </MenuRoot>
    );
}
