import type { BenchmarkDataset } from './types';

import apiService from '../../common/api/api.service';

const { get } = apiService();

export async function fetchBenchmarks(signal?: AbortSignal): Promise<BenchmarkDataset> {
    return get<BenchmarkDataset>(`${import.meta.env.BASE_URL}data/benchmarks.json`, { signal });
}
