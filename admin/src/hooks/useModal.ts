import { useEffect, useRef } from 'react'

/** Abre el `<dialog>` como ventana modal en cuanto aparece. */
export function useModal() {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])
  return ref
}
