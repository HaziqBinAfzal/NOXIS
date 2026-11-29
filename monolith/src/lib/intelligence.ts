export type NetworkRecord = Record<string, string | number>;

export interface Attribution {
    feature: string;
    observed_value: string | number;
    contribution: number;
    direction: string;
}

export interface Explanation {
    output_space: string;
    base_value: number;
    raw_margin: number;
    additivity_error: number;
    features: Attribution[];
}

export interface Analysis {
    prediction: string;
    review_priority: "High" | "Review" | "Low";

    primary: {
        model: string;
        prediction: string;
        binary_attack_score: number;
        decision_threshold: number;
        conditional_attack_scores: Record<string, number>;
        binary_explanation: Explanation;
        category_explanation: Explanation | null;
    };

    neural: {
        prediction: string;
        model_score: number;
        class_scores: Record<string, number>;
    };

    anomaly: {
        reconstruction_error: number;
        threshold: number;
        threshold_ratio: number;
        flagged: boolean;
        top_reconstruction_errors: {
            feature: string;
            encoded_squared_error: number;
        }[];
    };

    correlation: {
        category_agreement: boolean;
        binary_agreement: boolean;
        near_decision_boundary: boolean;
        unknown_categories: {
            feature: string;
            value: string;
        }[];
        reasons: string[];
    };

    runtime: {
        neural_device: string;
        analysis_ms: number;
    };

    limitations: string[];
}

export interface AnalysisResponse {
    analysis: Analysis;
    actual_class?: string;
    case: {id: string} | null;
}

export interface ReplaySample {
    index: number;
    record: NetworkRecord;
    actual_class: string;
    source: string;
}

export interface Schema {
    features: string[];
    numerical: string[];
    categorical: Record<string, string[]>;
    classes: string[];
}
