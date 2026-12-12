import { PokemonCard } from '@/components/PokemonCard'
import { PokemonCardSkeleton } from '@/components/PokemonCardSkeleton'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { usePokemonList } from '@/hooks/usePokemonList'
import { PAGE_SIZE } from '@/lib/pokeapi'

function App() {
  const { pokemon, status, hasMore, initialFailed, loadMore, retryInitial } = usePokemonList()
  const isInitialLoading = status === 'initial-loading'
  const isLoadingMore = status === 'loading-more'

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 font-heading text-3xl font-semibold">Pokédex</h1>

      <div
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
        aria-busy={isInitialLoading || isLoadingMore}
      >
        {pokemon.map((p) => (
          <PokemonCard key={p.id} pokemon={p} />
        ))}
        {isInitialLoading &&
          Array.from({ length: PAGE_SIZE }, (_, i) => <PokemonCardSkeleton key={i} />)}
      </div>

      <div className="mt-8 flex justify-center">
        {initialFailed && pokemon.length === 0 ? (
          <Button variant="outline" size="lg" onClick={retryInitial}>
            Try again
          </Button>
        ) : (
          !isInitialLoading &&
          hasMore && (
            <Button size="lg" className="h-11 px-5" onClick={loadMore} disabled={isLoadingMore}>
              {isLoadingMore && <Spinner data-icon="inline-start" />}
              {isLoadingMore ? 'Loading…' : 'Load more'}
            </Button>
          )
        )}
      </div>
    </main>
  )
}

export default App
