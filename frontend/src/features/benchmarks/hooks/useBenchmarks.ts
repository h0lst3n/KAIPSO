import { useEffect, useState } from 'react';
import type { BenchmarkDataset } from '../types';

import { fetchBenchmarks } from '../api';

type BenchmarkResult = {
    data: BenchmarkDataset | null;
    loading: boolean;
    error: string | null;
};

export function useBenchmarks(): BenchmarkResult {
    const [data, setData] = useState<BenchmarkResult['data']>(null);
    const [loading, setLoading] = useState<BenchmarkResult['loading']>(true);
    const [error, setError] = useState<BenchmarkResult['error']>(null);

    useEffect(() => {
        const controller = new AbortController();
        const loadBenchmarks = async () => {
            try {
                const result = await fetchBenchmarks(controller.signal);
                if (!controller.signal.aborted) {
                    setData(result);
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    setError(error instanceof Error ? error.message : 'Failed to load benchmarks');
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        void loadBenchmarks();

        return () => {
            controller.abort();
        };
    }, []);

    return { data, loading, error };
}
