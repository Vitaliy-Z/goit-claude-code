import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  fetchPokemonPage,
  isAbortError,
  PokeApiError,
  searchPokemonPage,
  type Pokemon,
  type PokemonPage,
} from '@/lib/pokeapi'

export type ListStatus = 'initial-loading' | 'loading-more' | 'idle'

type ListState = {
  /** The query this state was loaded for. */
  query: string
  pokemon: Pokemon[]
  status: ListStatus
  hasMore: boolean
  initialFailed: boolean
}

function initialState(query: string): ListState {
  return { query, pokemon: [], status: 'initial-loading', hasMore: true, initialFailed: false }
}

function loadedState(query: string, page: PokemonPage): ListState {
  return { query, pokemon: page.items, status: 'idle', hasMore: page.hasMore, initialFailed: false }
}

function failedState(query: string): ListState {
  return { ...initialState(query), status: 'idle', initialFailed: true }
}

function showError(error: unknown) {
  if (error instanceof PokeApiError) {
    toast.error(error.title, { description: error.message })
  } else {
    toast.error('Something went wrong', {
      description: 'Could not load Pokémon. Please try again.',
    })
  }
}

function fetchPage(query: string, offset: number, signal: AbortSignal): Promise<PokemonPage> {
  return query
    ? searchPokemonPage(query, offset, undefined, signal)
    : fetchPokemonPage(offset, undefined, signal)
}

/**
 * Loads Pokémon page by page. An empty query lists the whole catalog;
 * a non-empty query (trimmed, lower case) lists only names that contain it.
 */
export function usePokemonList(query: string) {
  const [state, setState] = useState<ListState>(() => initialState(query))

  const loadingRef = useRef(false)
  const countRef = useRef(0)
  const controllerRef = useRef<AbortController | null>(null)
  /** The query whose list is in state and fully loaded, or null. */
  const loadedQueryRef = useRef<string | null>(null)

  /** Starts a request and returns its controller; the previous one is aborted. */
  const begin = useCallback(() => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    loadingRef.current = true
    return controller
  }, [])

  const finish = useCallback((controller: AbortController) => {
    if (controllerRef.current === controller) {
      controllerRef.current = null
      loadingRef.current = false
    }
  }, [])

  // Load the first page whenever the query changes. The request lives inside the
  // effect, and state is set only after it settles. If the query comes back to the
  // one whose list is already in state, keep that list instead of loading it again.
  useEffect(() => {
    if (loadedQueryRef.current === query) return
    const controller = begin()
    const loadFirstPage = async () => {
      try {
        const page = await fetchPage(query, 0, controller.signal)
        countRef.current = page.items.length
        loadedQueryRef.current = query
        setState(loadedState(query, page))
      } catch (error) {
        if (isAbortError(error)) return
        countRef.current = 0
        loadedQueryRef.current = null
        setState(failedState(query))
        showError(error)
      } finally {
        finish(controller)
      }
    }
    void loadFirstPage()
    return () => {
      controller.abort()
      finish(controller)
    }
  }, [query, begin, finish])

  const loadMore = useCallback(async () => {
    if (loadingRef.current) return
    const controller = begin()
    setState((prev) => ({ ...prev, status: 'loading-more' }))

    try {
      const page = await fetchPage(query, countRef.current, controller.signal)
      countRef.current += page.items.length
      setState((prev) => ({
        ...prev,
        pokemon: [...prev.pokemon, ...page.items],
        status: 'idle',
        hasMore: page.hasMore,
      }))
    } catch (error) {
      // Aborted (the query changed): leave the list as it was, but not stuck loading.
      setState((prev) => (prev.status === 'loading-more' ? { ...prev, status: 'idle' } : prev))
      if (isAbortError(error)) return
      showError(error)
    } finally {
      finish(controller)
    }
  }, [query, begin, finish])

  const retryInitial = useCallback(async () => {
    if (loadingRef.current) return
    const controller = begin()
    setState(initialState(query))

    try {
      const page = await fetchPage(query, 0, controller.signal)
      countRef.current = page.items.length
      loadedQueryRef.current = query
      setState(loadedState(query, page))
    } catch (error) {
      if (isAbortError(error)) return
      countRef.current = 0
      loadedQueryRef.current = null
      setState(failedState(query))
      showError(error)
    } finally {
      finish(controller)
    }
  }, [query, begin, finish])

  // Until the state catches up with a new query, show an empty list that is loading.
  const view = state.query === query ? state : initialState(query)

  return {
    pokemon: view.pokemon,
    status: view.status,
    hasMore: view.hasMore,
    initialFailed: view.initialFailed,
    loadMore: () => void loadMore(),
    retryInitial: () => void retryInitial(),
  }
}
