import type { Tank } from '../../types/tank'

interface TankCardProps {
  tank: Tank
}

export function TankCard({ tank }: TankCardProps) {
  return (
    <article className="tank-card">
      <h3>{tank.name}</h3>
      <p>
        Tier {tank.tier} · {tank.nation}
      </p>
    </article>
  )
}
