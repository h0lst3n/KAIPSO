import { Alert, Center, Loader, Stack, Text, Title } from '@mantine/core';
import { CircleExclamationPoint } from 'lucide-react';

import { useBenchmarks } from './hooks/useBenchmarks';
import BenchmarkOverview from './components/BenchmarkOverview';
import BenchmarkCharts from './components/BenchmarkCharts';
import BenchmarkHistory from './components/BenchmarkHistory';
import BenchmarkMethodology from './components/BenchmarkMethodology';

export function BenchmarkDashboard() {
    const { data, loading, error } = useBenchmarks();

    if (loading) {
        return (
            <Center mih={300}>
                <Loader color="blue" size="lg" type="bars" />
            </Center>
        );
    }

    if (error) {
        return (
            <Alert
                variant="light"
                color="red"
                radius="lg"
                title="Benchmark Loading Error"
                icon={<CircleExclamationPoint />}
            >
                {error}
            </Alert>
        );
    }

    if (!data || data.epics.length === 0) {
        return (
            <Alert
                variant="light"
                color="yellow"
                radius="lg"
                title="No benchmark data"
                icon={<CircleExclamationPoint />}
            >
                There is no benchmark data
            </Alert>
        );
    }

    const latestBaseline = data.epics.at(-1);

    return (
        <Stack gap="xl">
            <div>
                <Title order={1}>Evaluation dashboard</Title>

                <Text c="dimmed" mt="xs">
                    Historical benchmark results and investigation quality
                </Text>
            </div>

            {latestBaseline && (
                <Stack gap="md">
                    <Title order={2} size="h3">
                        Latest benchmark — {latestBaseline.id.toUpperCase()}
                    </Title>

                    <BenchmarkOverview baseline={latestBaseline} />
                </Stack>
            )}
            <BenchmarkCharts baselines={data.epics} />

            <BenchmarkHistory baselines={data.epics} title="Epic benchmarks" />

            {data.releases.length > 0 && (
                <BenchmarkHistory baselines={data.releases} title="Release benchmarks" />
            )}
            <BenchmarkMethodology />
        </Stack>
    );
}
