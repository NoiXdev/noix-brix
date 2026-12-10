import { Prose, ProseTable } from '@noix-dev/brix-react';

// Stored HTML, cleaned by the application before it gets here: Prose does not sanitise. It goes
// in through dangerouslySetInnerHTML on Prose itself.
const note = '<h1>Wheel truing stand</h1><p>Keep the gauge arms <b>clean and dry</b>.</p>';

export function Example() {
    return (
        <>
            <Prose headingOffset={1} dangerouslySetInnerHTML={{ __html: note }} />
            <Prose>
                <h2>Customer note</h2>
                <p>Collects on Friday after 16:00.</p>
                {/* A table written here goes in its scroll box. */}
                <ProseTable>
                    <table>
                        <tbody>
                            <tr>
                                <th>Chain, 11-speed</th>
                                <td>£34.00</td>
                            </tr>
                        </tbody>
                    </table>
                </ProseTable>
            </Prose>
        </>
    );
}
