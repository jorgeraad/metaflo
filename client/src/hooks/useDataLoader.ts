import { useState, useEffect } from 'react';

interface UseDataLoaderOptions<T> {
    loadData: () => Promise<T>;
    initialData?: T | null;
    autoLoad?: boolean;
}

interface UseDataLoaderResult<T> {
    data: T | null;
    isLoading: boolean;
    error: Error | null;
    reload: () => Promise<void>;
}

export function useDataLoader<T>({
    loadData,
    initialData = null,
    autoLoad = true
}: UseDataLoaderOptions<T>): UseDataLoaderResult<T> {
    const [data, setData] = useState<T | null>(initialData);
    const [isLoading, setIsLoading] = useState(autoLoad);
    const [error, setError] = useState<Error | null>(null);

    const load = async () => {
        try {
            setIsLoading(true);
            setError(null);
            const result = await loadData();
            setData(result);
        } catch (err) {
            setError(err instanceof Error ? err : new Error('An error occurred'));
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (autoLoad) {
            load();
        }
    }, []);

    return {
        data,
        isLoading,
        error,
        reload: load
    };
}