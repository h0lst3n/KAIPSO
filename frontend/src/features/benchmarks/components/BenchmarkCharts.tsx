import type { ReactElement } from 'react';
import { Stack, Paper, Title, SimpleGrid, Text } from '@mantine/core';
import { LineChart, BarChart } from '@mantine/charts';

import type { BenchmarkBaseline } from '../types';

type BenchmarkChartsProps = {
    baselines: BenchmarkBaseline[];
};

const ScoreChart = ({ baselines }: BenchmarkChartsProps): ReactElement => (
    <Paper withBorder radius="md" p="lg">
        <Stack gap="md">
            <Title order={3} size="h4">
                Investigation quality
            </Title>

            <LineChart
                h={300}
                data={baselines}
                dataKey="id"
                yAxisProps={{ domain: [0, 100] }}
                unit="%"
                series={[
                    {
                        name: 'score_percent',
                        label: 'Manual evaluation score (%)',
                        color: 'var(--mantine-primary-color-filled)',
                    },
                ]}
                curveType="linear"
                connectNulls={false}
            />
        </Stack>
    </Paper>
);

const LatencyChart = ({ baselines }: BenchmarkChartsProps): ReactElement => (
    <Paper withBorder radius="md" p="lg">
        <Stack gap="md">
            <Title order={3} size="h4">
                Response latency
            </Title>

            <LineChart
                h={300}
                data={baselines}
                dataKey="id"
                unit="s"
                series={[
                    {
                        name: 'mean_latency_seconds',
                        label: 'Mean Latency (seconds)',
                        color: 'var(--mantine-primary-color-filled)',
                    },
                ]}
                curveType="linear"
                connectNulls={false}
            />
        </Stack>
    </Paper>
);

const TokenChart = ({ baselines }: BenchmarkChartsProps): ReactElement => (
    <Paper withBorder radius="md" p="lg">
        <Stack gap="md">
            <Title order={3} size="h4">
                Token consumption
            </Title>

            <BarChart
                h={300}
                data={baselines.filter(
                    ({ input_tokens, output_tokens }) =>
                        input_tokens !== null || output_tokens !== null,
                )}
                dataKey="id"
                withLegend
                series={[
                    {
                        name: 'input_tokens',
                        label: 'Input tokens',
                        color: 'var(--mantine-primary-color-filled)',
                    },
                    { name: 'output_tokens', label: 'Output tokens', color: 'sand.4' },
                ]}
            />
            <Text size="xs" c="dimmed">
                Token usage measurements are available from E05.
            </Text>
        </Stack>
    </Paper>
);

const BenchmarkCharts = ({ baselines }: BenchmarkChartsProps): ReactElement => (
    <Stack gap="lg">
        <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg">
            <ScoreChart baselines={baselines} />
            <LatencyChart baselines={baselines} />
        </SimpleGrid>

        <TokenChart baselines={baselines} />
    </Stack>
);

export default BenchmarkCharts;
