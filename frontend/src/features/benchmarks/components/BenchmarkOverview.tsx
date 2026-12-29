import type { ReactElement } from 'react';
import { SimpleGrid } from '@mantine/core';

import type { BenchmarkBaseline } from '../types';
import MetricCard from './MetricCard';

type BenchmarkOverviewProps = {
    baseline: BenchmarkBaseline;
};

const BenchmarkOverview = ({ baseline }: BenchmarkOverviewProps): ReactElement => {
    const metrics = [
        {
            label: 'Quality score',
            value: baseline.score_percent?.toFixed(2) ?? 'N/A',
            unit: baseline.score_percent !== null ? '%' : '',
            description: 'Manual evaluation score (%)',
        },
        {
            label: 'Mean latency',
            value: baseline.mean_latency_seconds?.toFixed(2) ?? 'N/A',
            unit: baseline.mean_latency_seconds !== null ? ' s' : '',
            description: 'Average HTTP round trip (seconds)',
        },
        {
            label: 'Input tokens',
            value: baseline.input_tokens?.toLocaleString('en-US') ?? 'N/A',
            description: 'Total input token consumption',
        },
        {
            label: 'Output tokens',
            value: baseline.output_tokens?.toLocaleString('en-US') ?? 'N/A',
            description: 'Total output token consumption',
        },
        {
            label: 'Reasoning tokens',
            value: baseline.reasoning_tokens?.toLocaleString('en-US') ?? 'N/A',
            description: 'Reasoning tokens included in output',
        },
        {
            label: 'HTTP success',
            value:
                baseline.http_success !== null && baseline.number_of_cases !== null
                    ? `${baseline.http_success}/${baseline.number_of_cases}`
                    : 'N/A',
            description: 'Successful benchmark requests',
        },
    ];

    return (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
            {metrics.map((metric) => (
                <MetricCard key={metric.label} {...metric} />
            ))}
        </SimpleGrid>
    );
};

export default BenchmarkOverview;
