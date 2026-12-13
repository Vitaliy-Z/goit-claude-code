const API_BASE_URL = 'https://pokeapi.co/api/v2'

export const PAGE_SIZE = 40

export type Pokemon = {
  id: number
  name: string
  image: string | null
  types: string[]
  /** Height in meters. */
  height: number
  /** Weight in kilograms. */
  weight: number
  hp: number
  attack: number
  defense: number
}

export type PokemonPage = {
  items: Pokemon[]
  hasMore: boolean
}

type NamedResourceList = {
  next: string | null
  results: { name: string; url: string }[]
}

type PokemonResponse = {
  id: number
  name: string
  height: number
  weight: number
  sprites: {
    front_default: string | null
    other?: { 'official-artwork'?: { front_default: string | null } }
  }
  types: { slot: number; type: { name: string } }[]
  stats: { base_stat: number; stat: { name: string } }[]
}

/** Error with a message that is safe to show to the user. */
export class PokeApiError extends Error {
  readonly title: string

  constructor(title: string, message: string) {
    super(message)
    this.name = 'PokeApiError'
    this.title = title
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, { signal })
  } catch (error) {
    if (isAbortError(error)) throw error
    throw new PokeApiError(
      'Network error',
      'Could not connect to PokeAPI. Check your internet connection and try again.',
    )
  }

  if (!response.ok) {
    throw new PokeApiError(
      'Server error',
      `PokeAPI returned an error (HTTP ${response.status}). Please try again later.`,
    )
  }

  try {
    return (await response.json()) as T
  } catch (error) {
    if (isAbortError(error)) throw error
    throw new PokeApiError(
      'Unexpected response',
      'PokeAPI returned unexpected data. Please try again later.',
    )
  }
}

function statValue(data: PokemonResponse, statName: string): number {
  return data.stats.find((s) => s.stat.name === statName)?.base_stat ?? 0
}

function toPokemon(data: PokemonResponse): Pokemon {
  return {
    id: data.id,
    name: data.name,
    image:
      data.sprites.other?.['official-artwork']?.front_default ??
      data.sprites.front_default ??
      null,
    types: [...data.types].sort((a, b) => a.slot - b.slot).map((t) => t.type.name),
    height: data.height / 10,
    weight: data.weight / 10,
    hp: statValue(data, 'hp'),
    attack: statValue(data, 'attack'),
    defense: statValue(data, 'defense'),
  }
}

/**
 * Loads details for the given Pokémon names, in the same order.
 * All-or-nothing: if any request fails, the whole call rejects.
 */
async function fetchPokemonDetails(names: string[], signal?: AbortSignal): Promise<Pokemon[]> {
  const details = await Promise.all(
    names.map((name) => getJson<PokemonResponse>(`${API_BASE_URL}/pokemon/${name}`, signal)),
  )
  return details.map(toPokemon)
}

/**
 * Loads one page of Pokémon with their details.
 * The page is all-or-nothing: if any request fails, the whole call rejects.
 */
export async function fetchPokemonPage(
  offset: number,
  limit: number = PAGE_SIZE,
  signal?: AbortSignal,
): Promise<PokemonPage> {
  const list = await getJson<NamedResourceList>(
    `${API_BASE_URL}/pokemon?limit=${limit}&offset=${offset}`,
    signal,
  )

  const items = await fetchPokemonDetails(
    list.results.map((item) => item.name),
    signal,
  )

  return { items, hasMore: list.next !== null }
}

let namesPromise: Promise<string[]> | null = null

/** Rejects with an AbortError as soon as the signal aborts. */
function abortable<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'))
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

/**
 * Loads the names of all Pokémon in one request (~1350 names).
 * A successful result is cached for the life of the page; a failed one is not.
 * The shared request is never aborted; the signal only stops this caller waiting.
 */
export function fetchAllPokemonNames(signal?: AbortSignal): Promise<string[]> {
  if (!namesPromise) {
    namesPromise = getJson<NamedResourceList>(`${API_BASE_URL}/pokemon?limit=100000&offset=0`)
      .then((list) => list.results.map((item) => item.name))
      .catch((error: unknown) => {
        namesPromise = null
        throw error
      })
  }
  return abortable(namesPromise, signal)
}

/** Starts loading the name list in the background. Errors are ignored here. */
export function prefetchPokemonNames(): void {
  fetchAllPokemonNames().catch(() => {})
}

/**
 * Loads one page of Pokémon whose name contains the query.
 * The query must already be trimmed and lower case.
 */
export async function searchPokemonPage(
  query: string,
  offset: number,
  limit: number = PAGE_SIZE,
  signal?: AbortSignal,
): Promise<PokemonPage> {
  const names = await fetchAllPokemonNames(signal)
  const matches = names.filter((name) => name.includes(query))
  const items = await fetchPokemonDetails(matches.slice(offset, offset + limit), signal)
  return { items, hasMore: offset + limit < matches.length }
}
