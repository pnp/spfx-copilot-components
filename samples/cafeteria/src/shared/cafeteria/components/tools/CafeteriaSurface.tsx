import * as React from "react"
import { makeStyles } from "@fluentui/react-components"

import { ccThemeStyle, ccVars, ccVisualTokens, type CcTheme } from "../../theme/tokens"

const useStyles = makeStyles({
  root: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    minHeight: "100%",
    backgroundImage: ccVars.surface,
    color: ccVars.text,
    border: `1px solid ${ccVars.line}`,
    borderRadius: ccVisualTokens.radiusXl,
    overflow: "hidden",
    boxShadow: ccVisualTokens.shadowCard,
    boxSizing: "border-box",
    isolation: "isolate",
    ":focusVisible": { outlineColor: ccVars.focus },
  },
  fullscreen: {
    borderRadius: 0,
    border: "none",
    boxShadow: "none",
    width: "100%",
    height: "100dvh",
    minHeight: "100dvh",
    maxHeight: "100dvh",
  },
})

export interface ICafeteriaSurfaceProps {
  theme: CcTheme
  isFullscreen: boolean
  children: React.ReactNode
}

const CafeteriaSurface = React.forwardRef<HTMLDivElement, ICafeteriaSurfaceProps>((
  props,
  ref,
): React.ReactElement => {
  const styles = useStyles()
  return (
    <div
      ref={ref}
      className={`${styles.root} ${props.isFullscreen ? styles.fullscreen : ""}`}
      style={ccThemeStyle(props.theme)}
    >
      {props.children}
    </div>
  )
})

CafeteriaSurface.displayName = "CafeteriaSurface"

export default CafeteriaSurface
