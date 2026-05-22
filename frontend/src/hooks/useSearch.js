import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useInvestigationStore } from '../store/investigationStore'

export function useSearch() {
  const navigate = useNavigate()
  const {
    resetSession,
    setQuery,
    handleSessionStart,
    handleModuleResult,
    handleModuleError,
    handleModuleSkipped,
    handleProgress,
    handleDone,
    setStreamError,
  } = useInvestigationStore()

  const runSearch = useCallback(async (query, queryType = 'auto') => {
    resetSession()
    setQuery(query)
    navigate('/results')

    let response
    try {
      response = await fetch('/api/v1/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, query_type: queryType }),
      })
    } catch {
      setStreamError()
      return
    }

    if (!response.ok || !response.body) {
      setStreamError()
      return
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    const handlers = {
      session_start:   handleSessionStart,
      module_result:   handleModuleResult,
      module_error:    handleModuleError,
      module_skipped:  handleModuleSkipped,
      progress:        handleProgress,
      done:            () => handleDone(),
    }

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const messages = buffer.split('\n\n')
        buffer = messages.pop() ?? ''

        for (const message of messages) {
          if (!message.trim()) continue
          const lines = message.split('\n')
          let eventName = 'message'
          let dataStr = ''

          for (const line of lines) {
            if (line.startsWith('event: ')) eventName = line.slice(7).trim()
            if (line.startsWith('data: ')) dataStr = line.slice(6).trim()
          }

          if (dataStr && handlers[eventName]) {
            try {
              handlers[eventName](JSON.parse(dataStr))
            } catch {}
          }
        }
      }
    } catch {
      setStreamError()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return { runSearch }
}
