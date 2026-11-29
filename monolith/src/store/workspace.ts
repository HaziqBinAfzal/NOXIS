import { create } from "zustand";

export type Page =
    | "COMMAND"
    | "DETECT"
    | "SIGNALS"
    | "TRACE"
    | "NEURAL"
    | "ARCHIVE"
    | "DOSSIER"
    | "SYSTEM";

interface Workspace {
    page: Page;
    entered: boolean;
    setPage: (page: Page) => void;
    enter: () => void;
    exit: () => void;
}

export const useWorkspace = create<Workspace>((set) => ({
    page: "COMMAND",
    entered: false,

    setPage: page => set({ page }),

    enter: () => set({ entered: true }),

    exit: () => set({
        entered: false,
        page: "COMMAND"
    })
}));
