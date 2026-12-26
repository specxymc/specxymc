import { FlaskConical, X } from 'lucide-react'
import { useUI } from '@/store/uiStore'
import { mock } from '@/utils/constants'
export function Demo() {
  const show = useUI((s) => s.demo)
  return mock && show ? (
    <div className="demo">
      <FlaskConical />
      Demo / Mock API Mode
      <button
        aria-label="Dismiss demo banner"
        onClick={() => {
          sessionStorage.setItem('specxy.hideDemo', '1')
          useUI.setState({ demo: false })
        }}
      >
        <X />
      </button>
    </div>
  ) : null
}
