import { useCallback, useEffect, useState } from 'react'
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
  /** Text for the dialog when status is 'error'. */
  error: DetailsError | null
}

export type DetailsError = { title: string; message: string }

/** A PokeApiError has user-safe text that names the cause; other errors get general text. */
function toDetailsError(error: unknown): DetailsError {
  if (error instanceof PokeApiError) return { title: error.title, message: error.message }
  return { title: 'Something went wrong', message: 'Please try again.' }
}

/**
 * Loads the details of one Pokémon. Pass null to load nothing.
 * A new `requestId` starts a new request, even for the same name.
 * While `enabled` is false, nothing loads and a running request is aborted.
 * Loaded data stays in place. An error is shown only by the dialog (status 'error' and `error`),
 * not as a toast.
 */
export function usePokemonDetails(name: string | null, requestId: number, enabled: boolean) {
  const [attempt, setAttempt] = useState(0)
  const key = name === null ? '' : `${name}#${requestId}#${attempt}`
  const [state, setState] = useState<DetailsState>({
    key: '',
    details: null,
    status: 'loading',
    error: null,
  })

  useEffect(() => {
    if (name === null || !enabled) return
    const controller = new AbortController()
    fetchPokemonDetails(name, controller.signal).then(
      (details) => setState({ key, details, status: 'success', error: null }),
      (error: unknown) => {
        if (isAbortError(error)) return
        setState({ key, details: null, status: 'error', error: toDetailsError(error) })
      },
    )
    return () => controller.abort()
  }, [name, key, enabled])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  // Until the state catches up with a new name or attempt, it is loading.
  const view = state.key === key ? state : { details: null, status: 'loading' as const, error: null }

  return { details: view.details, status: view.status, error: view.error, retry }
}
