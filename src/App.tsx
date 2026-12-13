import { useEffect, useRef, useState } from 'react'
import { SearchIcon, SearchXIcon } from 'lucide-react'
import { PokemonCard } from '@/components/PokemonCard'
import { PokemonCardSkeleton } from '@/components/PokemonCardSkeleton'
import { PokemonDetailsDialog } from '@/components/PokemonDetailsDialog'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePokemonList } from '@/hooks/usePokemonList'
import { PAGE_SIZE, prefetchPokemonNames } from '@/lib/pokeapi'

const SEARCH_DEBOUNCE_MS = 300

/**
 * Turns search text into the form of PokeAPI names, which use only `a-z`, `0-9` and `-`:
 * `Flabébé` → `flabebe`, `Mr. Mime` → `mr-mime`, `Farfetch'd` → `farfetchd`.
 * Empty text gives '' (the whole catalog). Text with nothing left after this
 * (e.g. Cyrillic) gives null: it can match no name, so there is nothing to search.
 */
function toSearchQuery(text: string): string | null {
  const query = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
  return text.trim() !== '' && query === '' ? null : query
}

function App() {
  const [searchText, setSearchText] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [selectedName, setSelectedName] = useState<string | null>(null)
  const [isDetailsOpen, setIsDetailsOpen] = useState(false)
  const [detailsRequestId, setDetailsRequestId] = useState(0)
  const debouncedText = useDebouncedValue(searchText.trim(), SEARCH_DEBOUNCE_MS)
  const query = toSearchQuery(debouncedText)
  const { pokemon, status, hasMore, initialFailed, loadMore, retryInitial } = usePokemonList(query)
  const isInitialLoading = status === 'initial-loading'
  const isLoadingMore = status === 'loading-more'
  const isNothingFound =
    query === null ||
    (query !== '' && status === 'idle' && !initialFailed && pokemon.length === 0)

  // The Clear search button disappears, so move focus back to the search field.
  const clearSearch = () => {
    setSearchText('')
    searchInputRef.current?.focus()
  }

  // Load the name list in the background so search does not wait for it.
  useEffect(() => {
    prefetchPokemonNames()
  }, [])

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="font-heading text-3xl font-semibold">Pokédex</h1>
        <ThemeToggle />
      </div>

      <div className="relative mb-6 max-w-md">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          ref={searchInputRef}
          type="search"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search Pokémon by name"
          aria-label="Search Pokémon by name"
          className="h-11 pl-9"
        />
      </div>

      {isNothingFound ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>No Pokémon found</EmptyTitle>
            <EmptyDescription>
              Nothing matches "{debouncedText}". Check the spelling or try a shorter name.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" size="lg" className="h-11 px-5" onClick={clearSearch}>
              Clear search
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
          aria-busy={isInitialLoading || isLoadingMore}
        >
          {pokemon.map((p) => (
            <PokemonCard
              key={p.id}
              pokemon={p}
              onSelect={(name) => {
                setSelectedName(name)
                setDetailsRequestId((id) => id + 1)
                setIsDetailsOpen(true)
              }}
            />
          ))}
          {isInitialLoading &&
            Array.from({ length: PAGE_SIZE }, (_, i) => <PokemonCardSkeleton key={i} />)}
        </div>
      )}

      <div className="mt-8 flex justify-center">
        {initialFailed && pokemon.length === 0 ? (
          <Button variant="outline" size="lg" onClick={retryInitial}>
            Try again
          </Button>
        ) : (
          !isInitialLoading &&
          hasMore && (
            <Button size="lg" className="h-11 px-5" onClick={loadMore} disabled={isLoadingMore}>
              {isLoadingMore && <Spinner data-icon="inline-start" aria-hidden="true" />}
              {isLoadingMore ? 'Loading…' : 'Load more'}
            </Button>
          )
        )}
      </div>

      <PokemonDetailsDialog
        name={selectedName}
        requestId={detailsRequestId}
        open={isDetailsOpen}
        onOpenChange={setIsDetailsOpen}
      />
    </main>
  )
}

export default App
