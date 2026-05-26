import { useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useInvestigationStore,
  selectInvestigationEntities,
} from '../store/investigationStore'
import { entityToQueryType, normalizePivotValue } from '../utils/entityExtractor'

// Streams a single investigation's SSE events into the store.
async function streamInto(invId, query, queryType, handlers) {
  const {
    onSessionStart, onModuleResult, onModuleError,
    onModuleSkipped, onProgress, onDone, onStreamError,
  } = handlers

  const route = {
    session_start:  (d) => onSessionStart(invId, d),
    module_result:  (d) => onModuleResult(invId, d),
    module_error:   (d) => onModuleError(invId, d),
    module_skipped: (d) => onModuleSkipped(invId, d),
    progress:       (d) => onProgress(invId, d),
    done:           (d) => onDone(invId, d),
  }

  let response
  try {
    response = await fetch('/api/v1/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, query_type: queryType }),
    })
  } catch {
    onStreamError(invId)
    return false
  }

  if (!response.ok || !response.body) {
    onStreamError(invId)
    return false
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const frames = buffer.split('\n\n')
      buffer = frames.pop() ?? ''

      for (const frame of frames) {
        if (!frame.trim()) continue
        let eventName = 'message'
        let dataStr = ''
        for (const line of frame.split('\n')) {
          if (line.startsWith('event: ')) eventName = line.slice(7).trim()
          if (line.startsWith('data: ')) dataStr = line.slice(6).trim()
        }
        if (dataStr && route[eventName]) {
          try { route[eventName](JSON.parse(dataStr)) } catch {}
        }
      }
    }
    return true
  } catch {
    onStreamError(invId)
    return false
  }
}

// Wait for an investigation to settle (done or error).
function waitForCompletion(store, invId, timeoutMs = 90000) {
  return new Promise((resolve) => {
    const start = Date.now()
    const unsubscribe = store.subscribe((state) => {
      const inv = state.investigations[invId]
      if (!inv) { unsubscribe(); resolve(false); return }
      if (inv.streamStatus === 'done' || inv.streamStatus === 'error') {
        unsubscribe(); resolve(true)
      } else if (Date.now() - start > timeoutMs) {
        unsubscribe(); resolve(false)
      }
    })
  })
}

export function useSearch() {
  const navigate = useNavigate()
  const inFlight = useRef(new Set())

  const runSearch = useCallback(async (query, queryType = 'auto', opts = {}) => {
    const { parentId = null, parentEntity = null, navigateToResults = true } = opts

    const store = useInvestigationStore.getState()
    const invId = store.createInvestigation(query, queryType, parentId, parentEntity)

    if (navigateToResults && !parentId) navigate(`/results`)
    else if (navigateToResults) navigate(`/results`)

    inFlight.current.add(invId)

    const ok = await streamInto(invId, query, queryType, {
      onSessionStart:  store.onSessionStart,
      onModuleResult:  store.onModuleResult,
      onModuleError:   store.onModuleError,
      onModuleSkipped: store.onModuleSkipped,
      onProgress:      store.onProgress,
      onDone:          store.onDone,
      onStreamError:   store.onStreamError,
    })

    inFlight.current.delete(invId)

    // Recursive auto-pivot
    if (ok) {
      const recursive = useInvestigationStore.getState().recursive
      if (recursive.enabled) {
        await maybeRecurse(invId, recursive, navigate)
      }
    }

    return invId
  }, [navigate])

  const pivot = useCallback((entity, sourceInvestigationId) => {
    const qt = entityToQueryType(entity.type)
    if (!qt) return
    const value = normalizePivotValue(entity.type, entity.value)
    return runSearch(value, qt, {
      parentId: sourceInvestigationId,
      parentEntity: { type: entity.type, value: entity.value },
    })
  }, [runSearch])

  return { runSearch, pivot }
}

async function maybeRecurse(invId, recursive, navigate) {
  const store = useInvestigationStore.getState()
  const inv = store.investigations[invId]
  if (!inv) return

  const currentDepth = depthOf(inv, store.investigations)
  if (currentDepth >= recursive.depth) return

  const entities = selectInvestigationEntities(inv)

  const visited = new Set(store.recursive.visited)
  const visitableTypes = new Set(['email', 'username', 'ipv4', 'domain', 'phone'])

  const candidates = entities
    .filter(e => visitableTypes.has(e.type))
    .filter(e => !visited.has(`${e.type}:${e.value.toLowerCase()}`))
    .slice(0, recursive.breadth)

  for (const entity of candidates) {
    const key = `${entity.type}:${entity.value.toLowerCase()}`
    store.markVisited(key)

    const qt = entityToQueryType(entity.type)
    if (!qt) continue

    const childId = store.createInvestigation(
      normalizePivotValue(entity.type, entity.value),
      qt,
      invId,
      { type: entity.type, value: entity.value }
    )

    await streamInto(childId,
      normalizePivotValue(entity.type, entity.value), qt, {
      onSessionStart:  store.onSessionStart,
      onModuleResult:  store.onModuleResult,
      onModuleError:   store.onModuleError,
      onModuleSkipped: store.onModuleSkipped,
      onProgress:      store.onProgress,
      onDone:          store.onDone,
      onStreamError:   store.onStreamError,
    })

    // Recurse into this child if there's more depth
    if (currentDepth + 1 < recursive.depth) {
      await maybeRecurse(childId, recursive, navigate)
    }
  }
}

function depthOf(inv, investigations) {
  let depth = 0
  let cur = inv
  while (cur?.parentId) {
    depth += 1
    cur = investigations[cur.parentId]
  }
  return depth
}
