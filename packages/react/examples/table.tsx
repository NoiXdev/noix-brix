import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-react';

export function Example() {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Tag</TableHead>
                    <TableHead>Job</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                <TableRow>
                    <TableCell>W-1043</TableCell>
                    <TableCell>New chain</TableCell>
                </TableRow>
                <TableRow>
                    <TableCell>W-1044</TableCell>
                    <TableCell>Tyre change</TableCell>
                </TableRow>
            </TableBody>
        </Table>
    );
}
