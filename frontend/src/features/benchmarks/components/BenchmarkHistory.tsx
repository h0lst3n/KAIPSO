import type { ReactElement } from 'react';
import { Badge, Paper, Stack, Table, Title } from '@mantine/core';

import type { BenchmarkBaseline } from '../types';

type BenchmarkHistoryProps = {
    baselines: BenchmarkBaseline[];
    title?: string;
};

const BenchmarkHistory = ({
    baselines,
    title = 'Benchmark history',
}: BenchmarkHistoryProps): ReactElement => {
    const rows = [...baselines].reverse().map((baseline) => (
        <Table.Tr key={baseline.id}>
            <Table.Td fw={600}>{baseline.id.toUpperCase()}</Table.Td>
            <Table.Td>{baseline.date ?? 'N/A'}</Table.Td>
            <Table.Td>{baseline.model ?? 'N/A'}</Table.Td>
            <Table.Td>
                {baseline.score_percent !== null ? `${baseline.score_percent.toFixed(2)}%` : 'N/A'}
            </Table.Td>
            <Table.Td>
                {baseline.mean_latency_seconds !== null
                    ? `${baseline.mean_latency_seconds.toFixed(2)} s`
                    : 'N/A'}
            </Table.Td>
            <Table.Td>{baseline.input_tokens?.toLocaleString('en-US') ?? 'N/A'}</Table.Td>
            <Table.Td>{baseline.output_tokens?.toLocaleString('en-US') ?? 'N/A'}</Table.Td>
            <Table.Td>{baseline.reasoning_tokens?.toLocaleString('en-US') ?? 'N/A'}</Table.Td>
            <Table.Td>
                {baseline.http_success !== null && baseline.number_of_cases !== null ? (
                    <Badge
                        variant="light"
                        color={baseline.http_success === baseline.number_of_cases ? 'green' : 'red'}
                    >
                        {baseline.http_success}/{baseline.number_of_cases}
                    </Badge>
                ) : (
                    'N/A'
                )}
            </Table.Td>
        </Table.Tr>
    ));

    return (
        <Paper withBorder radius="md" p="lg">
            <Stack gap="md">
                <Title order={2} size="h3">
                    {title}
                </Title>

                <Table.ScrollContainer minWidth={1000}>
                    <Table striped highlightOnHover verticalSpacing="sm">
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>Baseline</Table.Th>
                                <Table.Th>Date</Table.Th>
                                <Table.Th>Model</Table.Th>
                                <Table.Th>Score</Table.Th>
                                <Table.Th>Latency</Table.Th>
                                <Table.Th>Input tokens</Table.Th>
                                <Table.Th>Output tokens</Table.Th>
                                <Table.Th>Reasoning tokens</Table.Th>
                                <Table.Th>HTTP success</Table.Th>
                            </Table.Tr>
                        </Table.Thead>

                        <Table.Tbody>{rows}</Table.Tbody>
                    </Table>
                </Table.ScrollContainer>
            </Stack>
        </Paper>
    );
};

export default BenchmarkHistory;
