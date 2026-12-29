import type { ReactElement } from 'react';
import { Paper, Stack, Title, Text, List, Divider } from '@mantine/core';

const CRITERIA = [
    'Evidence grounding',
    'Root cause reasoning',
    'Severity assessment',
    'Actionability',
    'Uncertainty handling',
    'Operational safety',
];

const BenchmarkMethodology = (): ReactElement => (
    <Paper withBorder radius="md" p="lg">
        <Stack gap="lg">
            <Title order={2} size="h3">
                Evaluation methodology
            </Title>

            <Stack gap="xs">
                <Title order={3} size="h4">
                    Qualitative assessment
                </Title>

                <Text size="sm">
                    Each incident is evaluated against six equally weighted criteria, scored from 0
                    to 5.
                </Text>

                <List size="sm" spacing="xs">
                    {CRITERIA.map((criterion) => (
                        <List.Item key={criterion}>{criterion}</List.Item>
                    ))}
                </List>

                <Text size="sm">
                    The maximum score is 30 points per scenario and 150 points across five
                    scenarios.
                </Text>
            </Stack>

            <Divider />

            <Stack gap="xs">
                <Title order={3} size="h4">
                    Deterministic validation
                </Title>

                <Text size="sm">
                    Automated checks evaluate HTTP success, schema compliance, request identity,
                    evidence preservation, and investigation integrity.
                </Text>

                <Text size="sm">
                    Passing deterministic checks does not guarantee semantic correctness or
                    establish that a proposed root cause is true.
                </Text>
            </Stack>

            <Divider />

            <Stack gap="xs">
                <Title order={3} size="h4">
                    Limitations
                </Title>

                <List size="sm" spacing="xs">
                    <List.Item>
                        The dataset consists of five synthetic incident scenarios.
                    </List.Item>
                    <List.Item>
                        Historical baseline results are based on individual runs rather than
                        repeated statistical trials.
                    </List.Item>
                    <List.Item>
                        Qualitative assessments involve non-blinded, AI-assisted review.
                    </List.Item>
                    <List.Item>
                        Differences between baselines do not establish causality or statistical
                        significance.
                    </List.Item>
                    <List.Item>
                        Model configurations and validation capabilities may differ between
                        historical baselines.
                    </List.Item>
                    <List.Item>Missing measurements are displayed as N/A.</List.Item>
                    <List.Item>
                        Reported reasoning tokens are included in output token totals where
                        available.
                    </List.Item>
                </List>

                <Text size="sm" c="dimmed">
                    These results are intended to document engineering progress, not to guarantee
                    production performance.
                </Text>
            </Stack>
        </Stack>
    </Paper>
);

export default BenchmarkMethodology;
