import { Card, CardContent, EmptyState } from '@noix-dev/brix-react';

export function Example() {
    return (
        <Card>
            <CardContent>
                <EmptyState
                    variant="no-results"
                    title="No jobs match"
                    description='Nothing matches "derailleur" with the status Ready.'
                    onReset={() => {
                        // clear the page's filters
                    }}
                />
            </CardContent>
        </Card>
    );
}
