import * as React from "react"
import {
  FluentProvider,
  IdPrefixProvider,
} from "@fluentui/react-components"

import type { ICafeteriaProps } from "./ICafeteriaProps"
import { useCafeteriaNavigation } from "../hooks/useCafeteriaNavigation"
import DashboardShell from "./shell/DashboardShell"
import InlineShell from "./shell/InlineShell"
import CafeteriaSurface from "./tools/CafeteriaSurface"
import NowServingBoard from "./tools/NowServingBoard"
import { cafeteriaDarkTheme, cafeteriaLightTheme } from "../theme/brand"

export default function Cafeteria(props: ICafeteriaProps): React.ReactElement {
  const {
    initialView,
    initialListFilter,
    initialSearchFilter,
    userDisplayName,
    siteTitle,
    hostContext,
    onRequestDisplayMode,
    onRequestSizeChange,
    strings,
  } = props
  const themeMode = hostContext.theme === "dark" ? "dark" : "light"
  const theme = themeMode === "dark" ? cafeteriaDarkTheme : cafeteriaLightTheme
  const nav = useCafeteriaNavigation(initialView, initialListFilter, initialSearchFilter)
  const surfaceRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const surface = surfaceRef.current
    if (!surface || typeof ResizeObserver === "undefined") return

    let frame = 0
    let lastHeight = 0
    const reportSize = (): void => {
      const bounds = surface.getBoundingClientRect()
      const width = Math.ceil(bounds.width)
      const height = hostContext.displayMode === "fullscreen"
        ? Math.max(600, Math.ceil(window.screen.availHeight - 48))
        : Math.min(720, Math.max(180, Math.ceil(bounds.height)))
      if (width <= 0 || height <= 0 || Math.abs(height - lastHeight) < 2) return
      lastHeight = height
      onRequestSizeChange(width, height).catch(() => undefined)
    }
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(reportSize)
    })
    observer.observe(surface)
    frame = window.requestAnimationFrame(reportSize)

    return () => {
      observer.disconnect()
      window.cancelAnimationFrame(frame)
    }
  }, [hostContext.displayMode, onRequestSizeChange, nav.view])

  const handleExpand = React.useCallback(async (): Promise<void> => {
    await onRequestDisplayMode("fullscreen")
  }, [onRequestDisplayMode])

  return (
    <IdPrefixProvider value="copilot-component-">
      <FluentProvider
        theme={theme}
        targetDocument={props.targetDocument}
        style={{
          minHeight: hostContext.displayMode === "fullscreen" ? "100dvh" : "100%",
          height: hostContext.displayMode === "fullscreen" ? "100dvh" : "auto",
          backgroundColor: "transparent",
        }}
      >
        <CafeteriaSurface
          ref={surfaceRef}
          theme={themeMode}
          isFullscreen={hostContext.displayMode === "fullscreen"}
        >
          {hostContext.displayMode === "fullscreen" ? (
            <DashboardShell siteTitle={siteTitle} userDisplayName={userDisplayName} strings={strings} nav={nav} />
          ) : (
            <>
              <NowServingBoard />
              <InlineShell
                siteTitle={siteTitle}
                userDisplayName={userDisplayName}
                strings={strings}
                nav={nav}
                onExpand={handleExpand}
              />
            </>
          )}
        </CafeteriaSurface>
      </FluentProvider>
    </IdPrefixProvider>
  )
}
