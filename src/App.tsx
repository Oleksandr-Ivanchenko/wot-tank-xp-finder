import { Filters } from './components/Filters/Filters'
import { Header } from './components/Header/Header'
import { PlayerSearch } from './components/PlayerSearch/PlayerSearch'
import { TankList } from './components/TankList/TankList'
import { useTankStore } from './store/useTankStore'
import './App.css'

function App() {
  const tanks = useTankStore((state) => state.tanks)

  return (
    <div className="app-shell">
      <Header />
      <main>
        <section className="hero-panel">
          <p className="eyebrow">World of Tanks EU</p>
          <h1>Tank XP Finder</h1>
          <p className="description">
            Plan the experience required to research tanks and modules using
            minimum-cost research paths.
          </p>
          <p className="status">Project foundation is ready</p>
        </section>
        <PlayerSearch />
        <Filters />
        <TankList tanks={tanks} />
      </main>
    </div>
  )
}

export default App
