export async function api<T>(
    path: string,
    method = "GET",
    data?: unknown,
    signal?: AbortSignal
): Promise<T> {

    const response = await fetch(
        `/api/${path}`,
        {
            method,
            signal,
            cache: "no-store",
            headers: method === "GET"
                ? undefined
                : {
                    "Content-Type": "application/json",
                    "x-noxis": "local"
                },
            body: data === undefined
                ? undefined
                : JSON.stringify(data)
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            typeof result.detail === "string"
                ? result.detail
                : JSON.stringify(result.detail)
        );
    }

    return result as T;
}

export interface Health {
    status: string;
    version: string;
    primary_engine: string;
    device: string;
    features: number;
    classes: string[];
}

export interface Comparison {
    v1_accuracy: number;
    v2_accuracy: number;
    v1_macro_f1: number;
    v2_macro_f1: number;
    v1_false_positive_rate: number;
    v2_false_positive_rate: number;
    v1_attack_detection_rate: number;
    v2_attack_detection_rate: number;
}

export interface Overview {
    primary_model: string;
    replay_records: number;
    replay_is_live_traffic: boolean;
    cases: {
        total: number;
        priorities: Record<string, number>;
        predictions: Record<string, number>;
        statuses: Record<string, number>;
    };
    benchmark_comparison: {
        test_strict: Comparison;
        test_benchmark: Comparison;
    };
}

export const percent = (n: number) =>
    `${(n * 100).toFixed(2)}%`;
