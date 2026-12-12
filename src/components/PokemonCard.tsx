import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Pokemon } from '@/lib/pokeapi'

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex flex-col items-center rounded-md bg-muted px-2 py-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

export function PokemonCard({ pokemon }: { pokemon: Pokemon }) {
  const name = capitalize(pokemon.name)

  return (
    <Card data-testid="pokemon-card">
      <div className="flex h-40 items-center justify-center bg-muted/50">
        {pokemon.image ? (
          <img
            src={pokemon.image}
            alt={name}
            loading="lazy"
            className="h-36 w-36 object-contain"
          />
        ) : (
          <span className="text-sm text-muted-foreground">No image</span>
        )}
      </div>
      <CardHeader>
        <CardDescription>#{String(pokemon.id).padStart(3, '0')}</CardDescription>
        <CardTitle>{name}</CardTitle>
        <div className="flex flex-wrap gap-1">
          {pokemon.types.map((type) => (
            <Badge key={type} variant="secondary">
              {capitalize(type)}
            </Badge>
          ))}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Height" value={`${pokemon.height} m`} />
          <Stat label="Weight" value={`${pokemon.weight} kg`} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="HP" value={pokemon.hp} />
          <Stat label="Attack" value={pokemon.attack} />
          <Stat label="Defense" value={pokemon.defense} />
        </div>
      </CardContent>
    </Card>
  )
}
