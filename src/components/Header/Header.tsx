export function Header() {
  return (
    <header className="app-header">
      <a className="brand" href={import.meta.env.BASE_URL} aria-label="Tank XP Finder home">
        Tank XP Finder
      </a>
    </header>
  )
}
