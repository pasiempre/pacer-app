import { Moon, Sun } from 'lucide-react'
import { useStore } from '../store'
import { Segmented } from './ui'

/** Active ⇄ Rest for one day. */
export function DaySwitch({
  iso,
  size = 'md'
}: {
  iso: string
  size?: 'sm' | 'md'
}): React.JSX.Element {
  const rest = useStore((s) => s.data.settings.restDays.includes(iso))
  const setRestDay = useStore((s) => s.setRestDay)
  return (
    <Segmented
      id={`day-${size}-${iso}`}
      size={size}
      value={rest ? 'rest' : 'active'}
      onChange={(v) => setRestDay(iso, v === 'rest')}
      options={[
        { id: 'active', label: 'Active', icon: Sun },
        { id: 'rest', label: 'Rest', icon: Moon }
      ]}
    />
  )
}
