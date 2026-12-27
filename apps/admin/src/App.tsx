import { Suspense } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider, QueryErrorResetBoundary } from '@tanstack/react-query'
import { ErrorBoundary } from 'react-error-boundary'
import { Toast } from './components/common/Toast'
import { Skeleton } from './components/common/Skeleton'
import { ErrorMessage } from './components/common/ErrorMessage'
import { AppRouter } from './routes/AppRouter'
import { query } from './services/api'
export function App() {
  return (
    <QueryClientProvider client={query}>
      <BrowserRouter>
        <QueryErrorResetBoundary>
          {({ reset }) => (
            <ErrorBoundary onReset={reset} FallbackComponent={ErrorMessage}>
              <Suspense fallback={<Skeleton />}>
                <AppRouter />
              </Suspense>
            </ErrorBoundary>
          )}
        </QueryErrorResetBoundary>
        <Toast />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
