import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export function PokemonCardSkeleton() {
  return (
    <Card data-testid="pokemon-card-skeleton" aria-hidden="true" className="pt-0">
      <Skeleton className="h-40 w-full rounded-none" />
      <CardHeader>
        <Skeleton className="h-4 w-10" />
        <Skeleton className="h-5 w-28" />
        <div className="flex gap-1">
          <Skeleton className="h-5 w-14 rounded-4xl" />
          <Skeleton className="h-5 w-14 rounded-4xl" />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
      </CardContent>
    </Card>
  )
}
