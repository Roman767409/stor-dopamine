// Header action slot of the admin panel: AdminLayout owns the element in the page header,
// a section renders its buttons there with <AdminHeaderActions> (a portal), so the button
// sits next to the H1 although the section is rendered in the content column.
import { createContext, useContext } from 'react'
import { createPortal } from 'react-dom'

const SlotContext = createContext(null)

export function AdminActionsSlot({ value, children }) {
  return <SlotContext.Provider value={value}>{children}</SlotContext.Provider>
}

function AdminHeaderActions({ children }) {
  const element = useContext(SlotContext)
  return element ? createPortal(children, element) : null
}

export default AdminHeaderActions
