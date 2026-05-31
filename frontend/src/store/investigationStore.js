import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { aggregateEntities, extractEntities } from '../utils/entityExtractor'

const newId = () => 'inv_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

const blankInvestigation = (id, query, queryType, parentId = null, parentEntity = null) => ({
  id,
  query,
  queryType,
  parentId,
  parentEntity,           // { type, value } if pivoted from another investigation
  childIds: [],
  modules: {},            // { [moduleName]: { status, data, error, duration, category, entities } }
  sessionMeta: null,
  progress: { completed: 0, total: 0, percent: 0 },
  streamStatus: 'idle',   // idle | streaming | done | error
  startedAt: Date.now(),
  durationMs: null,
})

export const useInvestigationStore = create(
  persist(
    (set, get) => ({
      investigations: {},
      currentId: null,
      historyOrder: [],    // most recent first

      recursive: {
        enabled: false,
        depth: 1,
        breadth: 3,
        visited: [],       // 'type:value' strings to avoid revisiting
      },

      // ─── Investigation lifecycle ─────────────────────────────────────────

      createInvestigation: (query, queryType, parentId = null, parentEntity = null) => {
        const id = newId()
        const inv = blankInvestigation(id, query, queryType, parentId, parentEntity)

        set((state) => {
          const investigations = { ...state.investigations, [id]: inv }
          if (parentId && investigations[parentId]) {
            investigations[parentId] = {
              ...investigations[parentId],
              childIds: [...investigations[parentId].childIds, id],
            }
          }
          return {
            investigations,
            currentId: id,
            historyOrder: [id, ...state.historyOrder.filter(i => i !== id)],
          }
        })

        return id
      },

      setCurrentInvestigation: (id) => set({ currentId: id }),

      removeInvestigation: (id) =>
        set((state) => {
          const { [id]: _, ...rest } = state.investigations
          const remainingIds = state.historyOrder.filter(i => i !== id)
          return {
            investigations: rest,
            historyOrder: remainingIds,
            currentId: state.currentId === id ? (remainingIds[0] ?? null) : state.currentId,
          }
        }),

      clearAll: () => set({
        investigations: {},
        currentId: null,
        historyOrder: [],
        recursive: { ...get().recursive, visited: [] },
      }),

      // ─── SSE event handlers (all keyed by investigation id) ──────────────

      _patch: (id, patch) => set((state) => {
        const inv = state.investigations[id]
        if (!inv) return state
        return {
          investigations: {
            ...state.investigations,
            [id]: typeof patch === 'function' ? patch(inv) : { ...inv, ...patch },
          },
        }
      }),

      onSessionStart: (id, payload) => get()._patch(id, {
        sessionMeta: payload,
        queryType: payload.detected_type,
        streamStatus: 'streaming',
        progress: { completed: 0, total: payload.module_count, percent: 0 },
      }),

      onModuleResult: (id, payload) => {
        const entities = extractEntities(payload.data, payload.module)
        get()._patch(id, (inv) => ({
          ...inv,
          modules: {
            ...inv.modules,
            [payload.module]: {
              status: payload.status,
              data: payload.data,
              error: payload.error,
              duration: payload.duration,
              category: payload.category,
              entities,
            },
          },
        }))
      },

      onModuleError: (id, payload) => get()._patch(id, (inv) => ({
        ...inv,
        modules: {
          ...inv.modules,
          [payload.module]: {
            status: 'error',
            error: payload.error,
            duration: payload.duration,
            category: payload.category,
            entities: [],
          },
        },
      })),

      onModuleSkipped: (id, payload) => get()._patch(id, (inv) => ({
        ...inv,
        modules: {
          ...inv.modules,
          [payload.module]: {
            status: 'skipped',
            error: payload.error,
            duration: payload.duration,
            category: payload.category,
            entities: [],
          },
        },
      })),

      onProgress: (id, payload) => get()._patch(id, { progress: payload }),

      onDone: (id, payload) => get()._patch(id, (inv) => ({
        ...inv,
        streamStatus: 'done',
        durationMs: payload?.duration ? Math.round(payload.duration * 1000) : Date.now() - inv.startedAt,
      })),

      onStreamError: (id) => get()._patch(id, { streamStatus: 'error' }),

      // ─── Recursive mode ──────────────────────────────────────────────────

      setRecursive: (patch) => set((state) => ({
        recursive: { ...state.recursive, ...patch },
      })),

      markVisited: (entityKey) => set((state) => ({
        recursive: {
          ...state.recursive,
          visited: state.recursive.visited.includes(entityKey)
            ? state.recursive.visited
            : [...state.recursive.visited, entityKey],
        },
      })),
    }),
    {
      name: 'icu-investigations',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        investigations: state.investigations,
        historyOrder: state.historyOrder,
        recursive: state.recursive,
      }),
      onRehydrateStorage: () => (state) => {
        // After rehydration, any investigation stuck "streaming" had its SSE
        // connection killed by the reload — mark them as error.
        if (!state?.investigations) return
        const fixed = { ...state.investigations }
        for (const id of Object.keys(fixed)) {
          if (fixed[id].streamStatus === 'streaming') {
            fixed[id] = { ...fixed[id], streamStatus: 'error' }
          }
        }
        state.investigations = fixed
      },
    }
  )
)

// ─── Selectors ─────────────────────────────────────────────────────────────

export const selectCurrent = (state) =>
  state.currentId ? state.investigations[state.currentId] : null

export const selectInvestigationEntities = (investigation) => {
  if (!investigation) return []
  const all = []
  for (const mod of Object.values(investigation.modules)) {
    if (mod.entities) all.push(...mod.entities)
  }
  return aggregateEntities(all, investigation.query)
}

export const selectInvestigationRoots = (state) => {
  return state.historyOrder
    .map(id => state.investigations[id])
    .filter(inv => inv && !inv.parentId)
}

export const selectInvestigationTree = (state, rootId) => {
  const root = state.investigations[rootId]
  if (!root) return null
  const buildNode = (id) => {
    const node = state.investigations[id]
    if (!node) return null
    return {
      ...node,
      children: node.childIds.map(buildNode).filter(Boolean),
    }
  }
  return buildNode(rootId)
}
