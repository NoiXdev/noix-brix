import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@noix-dev/brix-react';

export function Example() {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Repair job 1042</CardTitle>
                <CardDescription>Commuter bike, 28 inch wheels</CardDescription>
            </CardHeader>
            <CardContent>New rear tyre and a brake adjustment.</CardContent>
            <CardFooter>Ready on Friday</CardFooter>
        </Card>
    );
}
