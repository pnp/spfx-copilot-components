import * as React from "react"
import { Caption1, makeStyles } from "@fluentui/react-components"

import { ccVars, ccVisualTokens } from "../../theme/tokens"

const useStyles = makeStyles({
  root: {
    display: "flex",
    alignItems: "baseline",
    gap: "8px",
    margin: "16px 0 8px",
  },
  label: {
    color: ccVars.text,
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "10.5px",
    fontWeight: 600,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
  },
  count: {
    color: ccVars.muted,
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "11px",
  },
  spacer: { flex: 1 },
})

export interface ISectionHeaderProps {
  label: string
  count?: number
  action?: React.ReactNode
}

export default function SectionHeader(props: ISectionHeaderProps): React.ReactElement {
  const styles = useStyles()
  return (
    <div className={styles.root}>
      <Caption1 className={styles.label}>{props.label}</Caption1>
      {props.count !== undefined && <Caption1 className={styles.count}>{props.count}</Caption1>}
      <span className={styles.spacer} />
      {props.action}
    </div>
  )
}
