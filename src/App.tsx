import { useEffect, useState } from 'react'
import { ROUTES, Shell, type Route } from './components/Shell'
import { useConsole } from './state/ConsoleProvider'
import { AccountsPage } from './pages/Accounts'
import { ConnectPage } from './pages/Connect'
import { HistoryPage } from './pages/History'
import { LogsPage } from './pages/Logs'
import { OverviewPage } from './pages/Overview'
import { SettingsPage } from './pages/Settings'

const readRoute = (): Route => {
    const id = location.hash.replace(/^#\/?/, '') as Route
    return ROUTES.some(r => r.id === id) ? id : 'overview'
}

function useHashRoute(): Route {
    const [route, setRoute] = useState(readRoute)
    useEffect(() => {
        const onHash = () => setRoute(readRoute())
        window.addEventListener('hashchange', onHash)
        return () => window.removeEventListener('hashchange', onHash)
    }, [])
    return route
}

const PAGES: Record<Route, () => React.ReactElement> = {
    overview: OverviewPage,
    accounts: AccountsPage,
    logs: LogsPage,
    history: HistoryPage,
    settings: SettingsPage
}

export function App() {
    const route = useHashRoute()
    const { phase } = useConsole()
    useEffect(() => {
        document.title = `${ROUTES.find(r => r.id === route)?.title} · Rewards 控制台`
    }, [route])
    if (phase !== 'ready') return <ConnectPage />
    const Page = PAGES[route]
    return (
        <Shell route={route}>
            <Page />
        </Shell>
    )
}
