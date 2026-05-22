import { create } from 'zustand'

const initialState = {
  query: '',
  detectedType: null,
  modules: {},       // { [moduleName]: { status, data, error, duration, category } }
  progress: { completed: 0, total: 0, percent: 0 },
  sessionMeta: null,
  streamStatus: 'idle', // idle | streaming | done | error
}

export const useInvestigationStore = create((set) => ({
  ...initialState,

  setQuery: (query) => set({ query }),

  resetSession: () => set({ ...initialState }),

  handleSessionStart: (payload) =>
    set({
      sessionMeta: payload,
      detectedType: payload.detected_type,
      streamStatus: 'streaming',
      progress: { completed: 0, total: payload.module_count, percent: 0 },
    }),

  handleModuleResult: (payload) =>
    set((state) => ({
      modules: {
        ...state.modules,
        [payload.module]: {
          status: payload.status,
          data: payload.data,
          error: payload.error,
          duration: payload.duration,
          category: payload.category,
        },
      },
    })),

  handleModuleError: (payload) =>
    set((state) => ({
      modules: {
        ...state.modules,
        [payload.module]: {
          status: 'error',
          error: payload.error,
          duration: payload.duration,
          category: payload.category,
        },
      },
    })),

  handleModuleSkipped: (payload) =>
    set((state) => ({
      modules: {
        ...state.modules,
        [payload.module]: {
          status: 'skipped',
          error: payload.error,
          duration: payload.duration,
          category: payload.category,
        },
      },
    })),

  handleProgress: (payload) =>
    set({ progress: payload }),

  handleDone: () =>
    set({ streamStatus: 'done' }),

  setStreamError: () =>
    set({ streamStatus: 'error' }),
}))
