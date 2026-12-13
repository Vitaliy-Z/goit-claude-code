import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  fetchPokemonDetails,
  isAbortError,
  PokeApiError,
  type PokemonDetails,
} from '@/lib/pokeapi'

export type DetailsStatus = 'loading' | 'success' | 'error'

type DetailsState = {
  /** The name and attempt this state belongs to. */
  key: string
  details: PokemonDetails | null
  status: DetailsStatus
}

function showError(error: unknown) {
  if (error instanceof PokeApiError) {
    toast.error(error.title, { description: error.message })
  } else {
    toast.error('Something went wrong', {
      description: 'Could not load Pokémon details. Please try again.',
    })
  }
}

/**
 * Loads the details of one Pokémon. Pass null to load nothing.
 * A new `requestId` starts a new request, even for the same name.
 * While `enabled` is false, nothing loads and a running request is aborted,
 * so a closed dialog shows no error toast. Loaded data stays in place.
 */
export function usePokemonDetails(name: string | null, requestId: number, enabled: boolean) {
  const [attempt, setAttempt] = useState(0)
  const key = name === null ? '' : `${name}#${requestId}#${attempt}`
  const [state, setState] = useState<DetailsState>({ key: '', details: null, status: 'loading' })

  useEffect(() => {
    if (name === null || !enabled) return
    const controller = new AbortController()
    fetchPokemonDetails(name, controller.signal).then(
      (details) => setState({ key, details, status: 'success' }),
      (error: unknown) => {
        if (isAbortError(error)) return
        setState({ key, details: null, status: 'error' })
        showError(error)
      },
    )
    return () => controller.abort()
  }, [name, key, enabled])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  // Until the state catches up with a new name or attempt, it is loading.
  const view = state.key === key ? state : { details: null, status: 'loading' as const }

  return { details: view.details, status: view.status, retry }
}
