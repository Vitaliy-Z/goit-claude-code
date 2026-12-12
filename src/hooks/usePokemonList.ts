import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { fetchPokemonPage, isAbortError, PokeApiError, type Pokemon } from '@/lib/pokeapi'

export type ListStatus = 'initial-loading' | 'loading-more' | 'idle'

function showError(error: unknown) {
  if (error instanceof PokeApiError) {
    toast.error(error.title, { description: error.message })
  } else {
    toast.error('Something went wrong', {
      description: 'Could not load Pokémon. Please try again.',
    })
  }
}

export function usePokemonList() {
  const [pokemon, setPokemon] = useState<Pokemon[]>([])
  const [status, setStatus] = useState<ListStatus>('initial-loading')
  const [hasMore, setHasMore] = useState(true)
  const [initialFailed, setInitialFailed] = useState(false)

  const loadingRef = useRef(false)
  const countRef = useRef(0)
  const controllerRef = useRef<AbortController | null>(null)

  const load = useCallback(async (mode: 'initial' | 'more') => {
    if (loadingRef.current) return
    loadingRef.current = true

    const controller = new AbortController()
    controllerRef.current = controller
    setStatus(mode === 'initial' ? 'initial-loading' : 'loading-more')
    setInitialFailed(false)

    try {
      const page = await fetchPokemonPage(countRef.current, undefined, controller.signal)
      countRef.current += page.items.length
      setPokemon((prev) => [...prev, ...page.items])
      setHasMore(page.hasMore)
    } catch (error) {
      if (isAbortError(error)) return
      if (mode === 'initial') setInitialFailed(true)
      showError(error)
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null
        loadingRef.current = false
        setStatus('idle')
      }
    }
  }, [])

  useEffect(() => {
    void load('initial')
    return () => {
      controllerRef.current?.abort()
      controllerRef.current = null
      loadingRef.current = false
    }
  }, [load])

  const loadMore = useCallback(() => void load('more'), [load])
  const retryInitial = useCallback(() => void load('initial'), [load])

  return { pokemon, status, hasMore, initialFailed, loadMore, retryInitial }
}
