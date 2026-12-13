import * as React from "react"

export type SizeClass = "narrow" | "medium" | "wide" | "xwide"

export function sizeClassFor(width: number): SizeClass {
  if (width < 420) return "narrow"
  if (width < 640) return "medium"
  if (width < 900) return "wide"
  return "xwide"
}

export function useSizeClass(ref: React.RefObject<HTMLElement>): SizeClass {
  const [size, setSize] = React.useState<SizeClass>("medium")
  React.useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver((entries) => {
      const next = sizeClassFor(entries[0]?.contentRect.width ?? 0)
      setSize((current) => current === next ? current : next)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return size
}
