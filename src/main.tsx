import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { FeedbackProvider } from './components/feedback'
import { ConsoleProvider } from './state/ConsoleProvider'
import './styles/app.css'
import './styles/pages.css'

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <FeedbackProvider>
            <ConsoleProvider>
                <App />
            </ConsoleProvider>
        </FeedbackProvider>
    </StrictMode>
)
