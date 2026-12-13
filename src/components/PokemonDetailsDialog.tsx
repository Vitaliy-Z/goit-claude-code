import type { ReactNode } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { usePokemonDetails, type DetailsError } from '@/hooks/usePokemonDetails'
import type { Ability, LabeledValue, PokemonDetails, Stat } from '@/lib/pokeapi'

/** The highest base stat of any Pokémon; used to scale the stat bars. */
const MAX_BASE_STAT = 255

/** Hides the cast option. A module-level function keeps the same ref callback on every render. */
function disableRemotePlayback(audio: HTMLAudioElement | null) {
  if (audio) audio.disableRemotePlayback = true
}

type PokemonDetailsDialogProps = {
  /** The Pokémon to show; kept after closing so the close animation has content. */
  name: string | null
  /** Changes on every opening, so that each opening loads fresh data. */
  requestId: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PokemonDetailsDialog({
  name,
  requestId,
  open,
  onOpenChange,
}: PokemonDetailsDialogProps) {
  const { details, status, error, retry } = usePokemonDetails(name, requestId, open)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="pokemon-details" className="p-0 pt-10 sm:max-w-2xl">
        {/* Only this wrapper scrolls, so the close button in the top strip stays in view. */}
        <div
          data-testid="pokemon-details-scroll"
          className="max-h-[calc(85vh-2.5rem)] overflow-y-auto px-4 pb-4"
        >
          {status === 'success' && details ? (
            <DetailsView details={details} />
          ) : status === 'error' ? (
            <ErrorView error={error} onRetry={retry} />
          ) : (
            <LoadingView />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function LoadingView() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <DialogHeader>
        <DialogTitle className="sr-only">Loading Pokémon details</DialogTitle>
      </DialogHeader>
      <Skeleton className="mx-auto size-48" />
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

function ErrorView({ error, onRetry }: { error: DetailsError | null; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <DialogHeader>
        <DialogTitle>Could not load Pokémon details</DialogTitle>
        {/* The cause comes from PokeApiError, so a server error is not reported as a network one. */}
        <DialogDescription>
          {error ? `${error.title}: ${error.message}` : 'Please try again.'}
        </DialogDescription>
      </DialogHeader>
      <Button variant="outline" size="lg" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}

function DetailsView({ details }: { details: PokemonDetails }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="flex size-48 shrink-0 items-center justify-center rounded-xl bg-muted/50 dark:bg-primary/15">
          {details.image ? (
            <img src={details.image} alt={details.name} className="size-44 object-contain" />
          ) : (
            <span className="text-sm text-muted-foreground">No image</span>
          )}
        </div>
        <DialogHeader className="gap-2 pr-8">
          <p className="text-sm text-muted-foreground">#{String(details.id).padStart(3, '0')}</p>
          <DialogTitle className="text-2xl font-semibold">{details.name}</DialogTitle>
          {details.genus && <p className="text-sm text-muted-foreground">{details.genus}</p>}
          <TypeBadges types={details.types} />
          {details.description && (
            <DialogDescription className="text-foreground">{details.description}</DialogDescription>
          )}
        </DialogHeader>
      </div>

      <Section title="Info" show={details.info.length > 0}>
        <ValueGrid items={details.info} />
      </Section>

      <Section title="Abilities" show={details.abilities.length > 0}>
        <AbilityList abilities={details.abilities} />
      </Section>

      <Section title="Stats" show={details.stats.length > 0}>
        <StatList stats={details.stats} />
      </Section>

      <Section title="Held items" show={details.heldItems.length > 0}>
        <ul className="flex flex-col gap-2">
          {details.heldItems.map((item) => (
            <li key={item.name} className="rounded-md bg-muted px-3 py-2">
              <p className="font-medium">{item.name}</p>
              {item.versions.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {item.versions.map((v) => `${v.label}: ${v.value}`).join(', ')}
                </p>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Forms" show={details.forms.length > 0}>
        <BadgeList items={details.forms} />
      </Section>

      <Section title="Past types" show={details.pastTypes.length > 0}>
        <ul className="flex flex-col gap-2">
          {details.pastTypes.map((past) => (
            <li key={past.generation} className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">{past.generation}:</span>
              <TypeBadges types={past.types} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Past abilities" show={details.pastAbilities.length > 0}>
        <ul className="flex flex-col gap-2">
          {details.pastAbilities.map((past) => (
            <li key={past.generation} className="flex flex-col gap-1">
              <span className="text-muted-foreground">{past.generation}</span>
              <AbilityList abilities={past.abilities} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Past stats" show={details.pastStats.length > 0}>
        <ul className="flex flex-col gap-3">
          {details.pastStats.map((past) => (
            <li key={past.generation} className="flex flex-col gap-1">
              <span className="text-muted-foreground">{past.generation}</span>
              <StatList stats={past.stats} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Cries" show={details.cries.length > 0}>
        <ul className="flex flex-col gap-2">
          {details.cries.map((cry) => (
            <li key={cry.label} className="flex flex-wrap items-center gap-3">
              <span className="w-14 text-muted-foreground">{cry.label}</span>
              {/* No options menu: download, playback speed and casting are turned off. */}
              <audio
                controls
                controlsList="nodownload noplaybackrate noremoteplayback"
                ref={disableRemotePlayback}
                preload="none"
                src={cry.url}
                className="h-9 max-w-full"
              >
                <a href={cry.url}>{cry.label} cry</a>
              </audio>
            </li>
          ))}
        </ul>
      </Section>

      {(details.sprites.length > 0 ||
        details.moves.length > 0 ||
        details.gameIndices.length > 0) && (
        <Accordion className="rounded-lg border px-3">
          {details.sprites.length > 0 && (
            <AccordionItem value="sprites">
              <AccordionTrigger>Sprites ({details.sprites.length})</AccordionTrigger>
              <AccordionContent>
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {details.sprites.map((sprite) => (
                    <li
                      key={sprite.label}
                      className="flex flex-col items-center gap-1 rounded-md bg-muted p-2 text-center"
                    >
                      <img
                        src={sprite.url}
                        alt={`${details.name}: ${sprite.label}`}
                        loading="lazy"
                        className="size-20 object-contain"
                      />
                      <span className="text-xs text-muted-foreground">{sprite.label}</span>
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          )}
          {details.moves.length > 0 && (
            <AccordionItem value="moves">
              <AccordionTrigger>Moves ({details.moves.length})</AccordionTrigger>
              <AccordionContent>
                <BadgeList items={details.moves} />
              </AccordionContent>
            </AccordionItem>
          )}
          {details.gameIndices.length > 0 && (
            <AccordionItem value="game-indices">
              <AccordionTrigger>Game indices ({details.gameIndices.length})</AccordionTrigger>
              <AccordionContent>
                <ValueGrid items={details.gameIndices} />
              </AccordionContent>
            </AccordionItem>
          )}
        </Accordion>
      )}
    </div>
  )
}

function Section({ title, show, children }: { title: string; show: boolean; children: ReactNode }) {
  if (!show) return null
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-heading font-medium">{title}</h3>
      {children}
    </section>
  )
}

function TypeBadges({ types }: { types: string[] }) {
  if (types.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1">
      {types.map((type) => (
        <Badge
          key={type}
          className="bg-primary/10 text-primary dark:bg-primary/30 dark:text-primary-foreground"
        >
          {type}
        </Badge>
      ))}
    </div>
  )
}

function BadgeList({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((item) => (
        <Badge key={item} variant="secondary">
          {item}
        </Badge>
      ))}
    </div>
  )
}

function ValueGrid({ items }: { items: LabeledValue[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col rounded-md bg-muted px-3 py-2">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="font-medium">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function AbilityList({ abilities }: { abilities: Ability[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {abilities.map((ability) => (
        <Badge key={`${ability.name}-${ability.hidden}`} variant="secondary">
          {ability.name}
          {ability.hidden && <span className="text-muted-foreground"> · Hidden</span>}
        </Badge>
      ))}
    </div>
  )
}

function StatList({ stats }: { stats: Stat[] }) {
  return (
    <dl className="flex flex-col gap-1.5">
      {stats.map((stat) => (
        // The EV note has its own column, so every bar has the same width and scale.
        <div key={stat.name} className="grid grid-cols-[8rem_2.5rem_1fr_3rem] items-center gap-2">
          <dt className="text-muted-foreground">{stat.name}</dt>
          <dd className="text-right font-medium tabular-nums">{stat.value}</dd>
          <dd className="h-2 overflow-hidden rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${Math.min(100, (stat.value / MAX_BASE_STAT) * 100)}%` }}
            />
          </dd>
          {stat.effort > 0 && (
            <dd className="text-xs text-muted-foreground">EV +{stat.effort}</dd>
          )}
        </div>
      ))}
    </dl>
  )
}
