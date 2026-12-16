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
async function fetchPokemonList(names: string[], signal?: AbortSignal): Promise<Pokemon[]> {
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

  const items = await fetchPokemonList(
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
  const items = await fetchPokemonList(matches.slice(offset, offset + limit), signal)
  return { items, hasMore: offset + limit < matches.length }
}

// ---------------------------------------------------------------------------
// Pokémon details (for the details dialog)
// ---------------------------------------------------------------------------

type NamedResource = { name: string; url: string }

type StatEntry = { base_stat: number; effort: number; stat: NamedResource }

type AbilityEntry = { ability: NamedResource | null; is_hidden: boolean; slot: number }

type TypeEntry = { slot: number; type: NamedResource }

/** Sprite URLs; a value is a URL, null, or a nested group of sprites. */
type SpriteGroup = { [key: string]: string | null | SpriteGroup | undefined }

type PokemonDetailsResponse = {
  id: number
  name: string
  base_experience: number | null
  height: number
  weight: number
  order: number
  is_default: boolean
  species: NamedResource
  types: TypeEntry[]
  past_types?: { generation: NamedResource; types: TypeEntry[] }[]
  abilities: AbilityEntry[]
  past_abilities?: { generation: NamedResource; abilities: AbilityEntry[] }[]
  stats: StatEntry[]
  past_stats?: { generation: NamedResource; stats: StatEntry[] }[]
  held_items: {
    item: NamedResource
    version_details: { rarity: number; version: NamedResource }[]
  }[]
  forms: NamedResource[]
  cries?: { latest: string | null; legacy: string | null } | null
  sprites: SpriteGroup
  game_indices: { game_index: number; version: NamedResource }[]
  moves: { move: NamedResource }[]
}

type PokemonSpeciesResponse = {
  flavor_text_entries: { flavor_text: string; language: NamedResource }[]
  genera: { genus: string; language: NamedResource }[]
}

export type LabeledValue = { label: string; value: string }
export type LabeledUrl = { label: string; url: string }
export type Ability = { name: string; hidden: boolean }
export type Stat = { name: string; value: number; effort: number }

/**
 * Pokémon details ready for display. Every string is non-empty and every
 * list holds only real values; optional fields are left out when the server
 * has no value for them.
 */
export type PokemonDetails = {
  id: number
  name: string
  image: string | null
  genus?: string
  description?: string
  types: string[]
  info: LabeledValue[]
  abilities: Ability[]
  stats: Stat[]
  heldItems: { name: string; versions: LabeledValue[] }[]
  forms: string[]
  pastTypes: { generation: string; types: string[] }[]
  pastAbilities: { generation: string; abilities: Ability[] }[]
  pastStats: { generation: string; stats: Stat[] }[]
  cries: LabeledUrl[]
  sprites: LabeledUrl[]
  moves: string[]
  gameIndices: LabeledValue[]
}

/** `special-attack` → `Special Attack`, `front_shiny` → `Front Shiny`. */
export function formatName(value: string): string {
  return value
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/** `generation-iii` → `Generation III`. */
function formatGeneration(value: string): string {
  const [, numeral] = value.split('-')
  return numeral ? `Generation ${numeral.toUpperCase()}` : formatName(value)
}

function isNonEmpty(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * Removes soft hyphens with any line break after them (they join a word split
 * across lines), then turns the remaining line breaks into single spaces.
 */
function cleanText(value: string): string {
  return value.replace(/\u00ad\s*/g, '').replace(/\s+/g, ' ').trim()
}

function toAbilities(entries: AbilityEntry[]): Ability[] {
  return [...entries]
    .sort((a, b) => a.slot - b.slot)
    .flatMap((entry) =>
      entry.ability && isNonEmpty(entry.ability.name)
        ? [{ name: formatName(entry.ability.name), hidden: entry.is_hidden }]
        : [],
    )
}

/** Stat name for display; `hp` is an abbreviation, so it is upper case. */
function formatStatName(value: string): string {
  return value === 'hp' ? 'HP' : formatName(value)
}

function toStats(entries: StatEntry[]): Stat[] {
  return entries
    .filter((entry) => isNonEmpty(entry.stat?.name) && Number.isFinite(entry.base_stat))
    .map((entry) => ({
      name: formatStatName(entry.stat.name),
      value: entry.base_stat,
      effort: Number.isFinite(entry.effort) ? entry.effort : 0,
    }))
}

function toTypes(entries: TypeEntry[]): string[] {
  return [...entries]
    .sort((a, b) => a.slot - b.slot)
    .map((entry) => entry.type?.name)
    .filter(isNonEmpty)
    .map(formatName)
}

/**
 * Collects every non-empty sprite URL, except the per-game `versions` groups (at any depth).
 * The label is built from the path without the `other` group, e.g. `Official Artwork · Front Shiny`.
 */
function collectSprites(group: SpriteGroup, path: string[] = []): LabeledUrl[] {
  return Object.entries(group).flatMap(([key, value]) => {
    if (key === 'versions') return []
    if (isNonEmpty(value as string | null | undefined)) {
      const label = [...path, key]
        .filter((part) => part !== 'other')
        .map(formatName)
        .join(' · ')
      return [{ label, url: value as string }]
    }
    if (value && typeof value === 'object') return collectSprites(value, [...path, key])
    return []
  })
}

function pushInfo(info: LabeledValue[], label: string, value: string | number | null | undefined) {
  if (value === null || value === undefined) return
  if (typeof value === 'number' && !Number.isFinite(value)) return
  const text = String(value)
  if (isNonEmpty(text)) info.push({ label, value: text })
}

function toPokemonDetails(
  data: PokemonDetailsResponse,
  species: PokemonSpeciesResponse | null,
): PokemonDetails {
  const englishFlavor = species?.flavor_text_entries
    .filter((entry) => entry.language.name === 'en' && isNonEmpty(entry.flavor_text))
    .at(-1)
  const englishGenus = species?.genera.find(
    (entry) => entry.language.name === 'en' && isNonEmpty(entry.genus),
  )
  const otherSprites = data.sprites.other as SpriteGroup | undefined
  const artwork = otherSprites?.['official-artwork'] as SpriteGroup | undefined
  const image = [artwork?.front_default, data.sprites.front_default].find(
    (url): url is string => isNonEmpty(url as string | null | undefined),
  )

  const info: LabeledValue[] = []
  // A missing height or weight is left out, not shown as "0 m" (null) or "NaN m" (undefined).
  if (Number.isFinite(data.height)) pushInfo(info, 'Height', `${data.height / 10} m`)
  if (Number.isFinite(data.weight)) pushInfo(info, 'Weight', `${data.weight / 10} kg`)
  pushInfo(info, 'Base experience', data.base_experience)
  pushInfo(info, 'Order', data.order)
  // A missing flag is left out, not shown as "No".
  if (typeof data.is_default === 'boolean') {
    pushInfo(info, 'Default form', data.is_default ? 'Yes' : 'No')
  }
  pushInfo(info, 'Species', data.species?.name ? formatName(data.species.name) : null)

  const cries: LabeledUrl[] = []
  if (isNonEmpty(data.cries?.latest)) cries.push({ label: 'Latest', url: data.cries.latest })
  if (isNonEmpty(data.cries?.legacy)) cries.push({ label: 'Legacy', url: data.cries.legacy })

  return {
    id: data.id,
    name: formatName(data.name),
    image: image ?? null,
    ...(englishGenus ? { genus: cleanText(englishGenus.genus) } : {}),
    ...(englishFlavor ? { description: cleanText(englishFlavor.flavor_text) } : {}),
    types: toTypes(data.types),
    info,
    abilities: toAbilities(data.abilities),
    stats: toStats(data.stats),
    heldItems: data.held_items
      .filter((held) => isNonEmpty(held.item?.name))
      .map((held) => ({
        name: formatName(held.item.name),
        versions: held.version_details
          .filter((detail) => isNonEmpty(detail.version?.name) && Number.isFinite(detail.rarity))
          .map((detail) => ({ label: formatName(detail.version.name), value: `${detail.rarity}%` })),
      })),
    forms: data.forms.map((form) => form.name).filter(isNonEmpty).map(formatName),
    pastTypes: (data.past_types ?? [])
      .map((past) => ({ generation: formatGeneration(past.generation.name), types: toTypes(past.types) }))
      .filter((past) => past.types.length > 0),
    pastAbilities: (data.past_abilities ?? [])
      .map((past) => ({
        generation: formatGeneration(past.generation.name),
        abilities: toAbilities(past.abilities),
      }))
      .filter((past) => past.abilities.length > 0),
    pastStats: (data.past_stats ?? [])
      .map((past) => ({ generation: formatGeneration(past.generation.name), stats: toStats(past.stats) }))
      .filter((past) => past.stats.length > 0),
    cries,
    sprites: collectSprites(data.sprites),
    moves: data.moves
      .map((entry) => entry.move?.name)
      .filter(isNonEmpty)
      .map(formatName)
      .sort((a, b) => a.localeCompare(b)),
    gameIndices: data.game_indices
      .filter((entry) => isNonEmpty(entry.version?.name) && Number.isFinite(entry.game_index))
      .map((entry) => ({ label: formatName(entry.version.name), value: String(entry.game_index) })),
  }
}

/**
 * Loads all details of one Pokémon, with the description and genus of its species.
 * The species is loaded from `species.url`, because a form's name differs from its species.
 * If only the species request fails, the details are still returned, without description and genus.
 */
export async function fetchPokemonDetails(
  name: string,
  signal?: AbortSignal,
): Promise<PokemonDetails> {
  const data = await getJson<PokemonDetailsResponse>(`${API_BASE_URL}/pokemon/${name}`, signal)
  let species: PokemonSpeciesResponse | null = null
  if (data.species?.url) {
    try {
      species = await getJson<PokemonSpeciesResponse>(data.species.url, signal)
    } catch (error) {
      if (isAbortError(error)) throw error
    }
  }
  return toPokemonDetails(data, species)
}
