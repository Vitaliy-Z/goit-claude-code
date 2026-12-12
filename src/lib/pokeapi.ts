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

  const details = await Promise.all(
    list.results.map((item) =>
      getJson<PokemonResponse>(`${API_BASE_URL}/pokemon/${item.name}`, signal),
    ),
  )

  return { items: details.map(toPokemon), hasMore: list.next !== null }
}
