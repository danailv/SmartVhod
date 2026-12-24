import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useData, useUser } from '../../contexts/AuthContext'
import { apartmentOwnerNames, ownerName } from '../../lib/selectors'
import { matches } from '../../lib/utils'

interface Hit { path: string; title: string; detail: string }
const LIMIT = 5

export function GlobalSearch() {
  const data = useData()
  const { canView } = useUser()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])

  if (!canView('apartments')) return null

  const buildingName = (id: string) => data.buildings.find((b) => b.id === id)?.name ?? ''
  const groups: { title: string; hits: Hit[] }[] = query.trim().length < 2 ? [] : [
    {
      title: 'Апартаменти',
      hits: data.apartments.filter((a) => matches(query, a.number, apartmentOwnerNames(data, a.id))).slice(0, LIMIT)
        .map((a) => ({ path: `/apartments/${a.id}`, title: a.number, detail: `${buildingName(a.buildingId)}, ${apartmentOwnerNames(data, a.id)}` })),
    },
    {
      title: 'Собственици',
      hits: data.owners.filter((o) => matches(query, ownerName(o), o.email, o.phone)).slice(0, LIMIT)
        .map((o) => ({ path: `/owners/${o.id}`, title: ownerName(o), detail: o.phone })),
    },
    {
      title: 'Сгради',
      hits: canView('buildings') ? data.buildings.filter((b) => matches(query, b.name, b.address, b.city)).slice(0, LIMIT)
        .map((b) => ({ path: `/buildings/${b.id}`, title: b.name, detail: `${b.address}, ${b.city}` })) : [],
    },
    {
      title: 'Плащания',
      hits: data.payments.filter((p) => matches(query, p.number, p.reference)).slice(0, LIMIT)
        .map((p) => ({ path: `/payments/${p.id}`, title: p.number, detail: p.payerName })),
    },
  ].filter((group) => group.hits.length > 0)

  return (
    <div ref={box} className="relative w-full max-w-md" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        type="search"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        placeholder="Търсене..."
        aria-label="Търсене на апартамент, собственик, сграда или плащане"
        className="h-9 w-full rounded-md border border-input bg-card pl-9 pr-3 text-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
      />
      {open && query.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 max-h-[70vh] overflow-y-auto rounded-md border bg-popover p-1 shadow-lg">
          {groups.length === 0 && <p className="p-3 text-sm text-muted-foreground">Няма резултати за „{query.trim()}“.</p>}
          {groups.map((group) => (
            <div key={group.title}>
              <p className="px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground">{group.title}</p>
              {group.hits.map((hit) => (
                <Link
                  key={hit.path}
                  to={hit.path}
                  onClick={() => { setOpen(false); setQuery('') }}
                  className="block rounded-sm px-3 py-1.5 text-sm hover:bg-accent focus:bg-accent focus:outline-none"
                >
                  <span className="font-medium">{hit.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{hit.detail}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
