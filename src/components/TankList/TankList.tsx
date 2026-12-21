import type { Tank } from '../../types/tank'
import { TankCard } from '../TankCard/TankCard'

interface TankListProps {
  tanks: readonly Tank[]
}

export function TankList({ tanks }: TankListProps) {
  if (tanks.length === 0) {
    return <p className="empty-state">No tank data loaded.</p>
  }

  return (
    <section aria-label="Tank list" className="tank-list">
      {tanks.map((tank) => (
        <TankCard key={tank.id} tank={tank} />
      ))}
    </section>
  )
}
