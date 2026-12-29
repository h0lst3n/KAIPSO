export type BenchmarkBaseline = {
    id: string;
    category: 'epics' | 'releases';
    date: string | null;
    application_version: string | null;
    model: string | null;
    number_of_cases: number | null;
    total_score: number | null;
    maximum_score: number | null;
    score_percent: number | null;
    mean_latency_seconds: number | null;
    input_tokens: number | null;
    output_tokens: number | null;
    reasoning_tokens: number | null;
    http_success: number | null;
    schema_compliant: number | null;
    reference_integrity: number | null;
    original_sources_preserved: number | null;
};

export type BenchmarkDataset = {
    schema_version: number;
    epics: BenchmarkBaseline[];
    releases: BenchmarkBaseline[];
};
