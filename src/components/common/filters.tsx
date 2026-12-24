import { useData } from '../../contexts/AuthContext'
import { Select, type SelectOption } from '../ui/select'
import { FormSelect } from './form'

export function FilterSelect({ label, all, options, value, onChange }: {
  label: string
  /** Text of the "no filter" option */
  all: string
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
}) {
  return <Select aria-label={label} className="sm:w-52" options={[{ value: '', label: all }, ...options]} value={value} onValueChange={onChange} />
}

export function useBuildingOptions() {
  const { buildings } = useData()
  return buildings.map((b) => ({ value: b.id, label: b.name }))
}

/** Hidden when there is only one building to choose */
export function BuildingFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const options = useBuildingOptions()
  return options.length > 1 ? <FilterSelect label="Сграда" all="Всички сгради" options={options} value={value} onChange={onChange} /> : null
}

/** The building of a form. With one building it is already chosen, so there is nothing to show. */
export function BuildingField(props: { options: SelectOption[]; disabled?: boolean; onChange?: (value: string) => void }) {
  return props.options.length > 1 ? <FormSelect name="buildingId" label="Сграда" {...props} /> : null
}
