import { Link } from 'react-router-dom'
import type { Apartment } from '../../types/entities'
import { useData } from '../../contexts/AuthContext'
import { APARTMENT_STATUS } from '../../lib/labels'
import { apartmentBalance, apartmentOwnerNames, apartmentResidents } from '../../lib/selectors'
import { cn, formatCurrency, formatPercent } from '../../lib/utils'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import { EmptyState, StatusBadge } from './page'

/** Debt in red, credit in green */
export function Balance({ cents }: { cents: number }) {
  if (cents === 0) return <span className="text-muted-foreground">{formatCurrency(0)}</span>
  return (
    <span className={cn('whitespace-nowrap font-medium tabular-nums', cents > 0 ? 'text-destructive' : 'text-success')}>
      {cents > 0 ? 'Дължи' : 'Кредит'} {formatCurrency(Math.abs(cents))}
    </span>
  )
}

export function ApartmentTable({ rows, showBuilding, empty }: { rows: Apartment[]; showBuilding?: boolean; empty: string }) {
  const data = useData()
  if (rows.length === 0) return <EmptyState title={empty} />
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Номер</TableHead>
          {showBuilding && <TableHead>Сграда</TableHead>}
          <TableHead className="text-right">Етаж</TableHead>
          <TableHead className="text-right">Площ</TableHead>
          <TableHead className="text-right">Идеални части</TableHead>
          <TableHead>Собственик</TableHead>
          <TableHead className="text-right">Живущи</TableHead>
          <TableHead>Статус</TableHead>
          <TableHead className="text-right">Салдо</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((a) => (
          <TableRow key={a.id}>
            <TableCell><Link to={`/apartments/${a.id}`} className="whitespace-nowrap font-medium text-primary hover:underline">{a.number}</Link></TableCell>
            {showBuilding && <TableCell>{data.buildings.find((b) => b.id === a.buildingId)?.name}</TableCell>}
            <TableCell className="text-right">{a.floor}</TableCell>
            <TableCell className="whitespace-nowrap text-right">{a.area} м²</TableCell>
            <TableCell className="text-right">{formatPercent(a.idealParts, 3)}</TableCell>
            <TableCell>{apartmentOwnerNames(data, a.id)}</TableCell>
            <TableCell className="text-right">{apartmentResidents(data, a.id).length}</TableCell>
            <TableCell><StatusBadge status={APARTMENT_STATUS[a.status]} /></TableCell>
            <TableCell className="text-right"><Balance cents={apartmentBalance(data.ledger, a.id)} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
