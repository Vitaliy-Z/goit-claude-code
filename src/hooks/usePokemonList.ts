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
  query: string | null
  pokemon: Pokemon[]
  status: ListStatus
  hasMore: boolean
  initialFailed: boolean
}

function initialState(query: string | null): ListState {
  return { query, pokemon: [], status: 'initial-loading', hasMore: true, initialFailed: false }
}

function loadedState(query: string, page: PokemonPage): ListState {
  return { query, pokemon: page.items, status: 'idle', hasMore: page.hasMore, initialFailed: false }
}

function failedState(query: string): ListState {
  return { ...initialState(query), status: 'idle', initialFailed: true }
}

/** The view for a null query: nothing loads, nothing is listed, nothing more to load. */
const NOTHING: ListState = {
  query: null,
  pokemon: [],
  status: 'idle',
  hasMore: false,
  initialFailed: false,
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
 * A null query means there is nothing to search: nothing loads, the list is empty,
 * and a running first-page request is aborted.
 */
export function usePokemonList(query: string | null) {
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

  /** Loads the first page of `query` into state. Shared by the effect and `retryInitial`. */
  const loadFirstPage = useCallback(
    async (query: string, controller: AbortController) => {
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
    },
    [finish],
  )

  // Load the first page whenever the query changes. The request lives inside the
  // effect, and state is set only after it settles. If the query comes back to the
  // one whose list is already in state, keep that list instead of loading it again.
  useEffect(() => {
    if (query === null || loadedQueryRef.current === query) return
    const controller = begin()
    void loadFirstPage(query, controller)
    return () => {
      controller.abort()
      finish(controller)
    }
  }, [query, begin, finish, loadFirstPage])

  // Plain functions: the hook returns new wrappers on every render anyway,
  // so useCallback would not keep them stable.
  const loadMore = async () => {
    if (query === null || loadingRef.current) return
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
  }

  const retryInitial = async () => {
    if (query === null || loadingRef.current) return
    const controller = begin()
    setState(initialState(query))
    await loadFirstPage(query, controller)
  }

  // Until the state catches up with a new query, show an empty list that is loading.
  const view = query === null ? NOTHING : state.query === query ? state : initialState(query)

  return {
    pokemon: view.pokemon,
    status: view.status,
    hasMore: view.hasMore,
    initialFailed: view.initialFailed,
    loadMore: () => void loadMore(),
    retryInitial: () => void retryInitial(),
  }
}
