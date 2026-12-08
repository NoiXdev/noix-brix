import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@noix-dev/brix-react';

export function Example() {
    return (
        <Select defaultValue="28">
            <SelectTrigger aria-label="Wheel size">
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="26">26 inch</SelectItem>
                <SelectItem value="28">28 inch</SelectItem>
                <SelectItem value="29">29 inch</SelectItem>
            </SelectContent>
        </Select>
    );
}
