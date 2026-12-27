import type { FallbackProps } from 'react-error-boundary'
import { Button } from './Button'
export function ErrorMessage({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <section className="panel stack m-5">
      <h2>Couldn’t load this view</h2>
      <p>{error instanceof Error ? error.message : 'Please try again.'}</p>
      <div className="row">
        <Button onClick={resetErrorBoundary}>Try again</Button>
        <a href="/">Go home</a>
      </div>
    </section>
  )
}
