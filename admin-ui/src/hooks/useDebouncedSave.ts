import { useEffect, useRef } from 'react'

/**
 * Ruft save() nach delay ms auf, wenn sich data ändert. Debounce: bei erneuter Änderung wird der Timer zurückgesetzt.
 * isReady: erst nach Laden der Initialdaten aktivieren. Erster Lauf nach isReady wird übersprungen (kein Speichern der geladenen Daten).
 */
export function useDebouncedSave<T>(
  data: T,
  save: (data: T) => Promise<void>,
  delay: number,
  isReady: boolean = true
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hasBeenReadyRef = useRef(false)

  useEffect(() => {
    if (!isReady) return
    if (!hasBeenReadyRef.current) {
      hasBeenReadyRef.current = true
      return
    }

    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      save(data).catch(() => {})
    }, delay)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [data, save, delay, isReady])
}
