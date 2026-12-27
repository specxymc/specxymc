import { useUI } from '@/store/uiStore'
import { Sidebar } from './Sidebar'
export function MobileMenu() {
  const open = useUI((s) => s.menu)
  return (
    <div className={'side-wrap ' + (open ? 'open' : '')}>
      {open && (
        <button
          className="overlay lg:hidden"
          aria-label="Dismiss menu"
          onClick={() => useUI.setState({ menu: false })}
        />
      )}
      <Sidebar />
    </div>
  )
}
