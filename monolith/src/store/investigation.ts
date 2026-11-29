import { create } from "zustand";

import type {
    Analysis,
    NetworkRecord
} from "../lib/intelligence";

interface InvestigationState {
    result: Analysis | null;
    record: NetworkRecord | null;
    actual: string | null;
    caseId: string | null;

    saveResult: (
        result: Analysis,
        record: NetworkRecord | null,
        actual: string | null,
        caseId: string | null
    ) => void;

    clear: () => void;
}

export const useInvestigation =
    create<InvestigationState>((set) => ({

        result: null,
        record: null,
        actual: null,
        caseId: null,

        saveResult: (result, record, actual, caseId) =>
            set({result, record, actual, caseId}),

        clear: () => set({
            result: null,
            record: null,
            actual: null,
            caseId: null
        })
    }));
