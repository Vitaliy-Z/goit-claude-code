import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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

type PokemonCardProps = {
  pokemon: Pokemon
  onSelect: (name: string) => void
}

export function PokemonCard({ pokemon, onSelect }: PokemonCardProps) {
  const name = capitalize(pokemon.name)

  return (
    <Card
      data-testid="pokemon-card"
      className="relative pt-0 transition-[scale,box-shadow] duration-200 ease-out hover:scale-[1.03] hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:scale-100"
    >
      <div className="flex h-40 items-center justify-center bg-muted/50 dark:bg-primary/15">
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
            <Badge
              key={type}
              className="bg-primary/10 text-primary dark:bg-primary/30 dark:text-primary-foreground"
            >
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
      {/* Covers the whole card, so the card text stays plain text and is not inside a button. */}
      <Button
        variant="ghost"
        onClick={() => onSelect(pokemon.name)}
        aria-label={`Show details for ${name}`}
        className="absolute inset-0 h-auto rounded-xl p-0 hover:bg-transparent focus-visible:ring-inset dark:hover:bg-transparent"
      />
    </Card>
  )
}
