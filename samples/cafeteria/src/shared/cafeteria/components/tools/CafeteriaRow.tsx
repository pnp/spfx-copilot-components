import * as React from "react"
import { Button, Caption1, Subtitle2, makeStyles, tokens } from "@fluentui/react-components"
import { FaChevronRight } from "react-icons/fa6"

import type { ICafeteria } from "../../models"
import { ccVars, ccVisualTokens } from "../../theme/tokens"
import StatusLine from "./StatusLine"

const useStyles = makeStyles({
  row: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 56px 24px",
    alignItems: "center",
    gap: tokens.spacingHorizontalM,
    width: "100%",
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    textAlign: "left",
    borderRadius: ccVisualTokens.radiusL,
    border: `1px solid ${ccVars.line}`,
    backgroundColor: ccVars.plate,
    justifyContent: "stretch",
    ":hover": {
      backgroundColor: ccVars.plate,
      boxShadow: ccVisualTokens.shadowRaised,
    },
  },
  closest: { boxShadow: `0 0 0 2px ${ccVars.leaf}` },
  copy: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalXXS, minWidth: 0 },
  flag: {
    width: "fit-content",
    padding: "2px 7px",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: ccVars.leaf,
    color: ccVars.white,
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "10px",
  },
  walk: { textAlign: "right" },
  number: {
    fontFamily: ccVisualTokens.fontDisplay,
    fontSize: "24px",
    fontWeight: 800,
    lineHeight: 1,
  },
  unit: { fontFamily: ccVisualTokens.fontMono, fontSize: "10px", color: ccVars.muted },
})

export interface ICafeteriaRowProps {
  cafeteria: ICafeteria
  walkMinutes?: number
  closest?: boolean
  onOpen: (cafeteriaId: string) => void
}

export default function CafeteriaRow(props: ICafeteriaRowProps): React.ReactElement {
  const styles = useStyles()
  return (
    <Button
      appearance="transparent"
      className={`${styles.row} ${props.closest ? styles.closest : ""}`}
      onClick={() => props.onOpen(props.cafeteria.id)}
      aria-label={`${props.cafeteria.title}, ${props.walkMinutes ? `${props.walkMinutes} minute walk, ` : ""}open menu`}
    >
      <div className={styles.copy}>
        {props.closest && <Caption1 className={styles.flag}>Closest</Caption1>}
        <Subtitle2>{props.cafeteria.title}</Subtitle2>
        <StatusLine cafeteria={props.cafeteria} />
        <Caption1>{props.cafeteria.building} · Floor {props.cafeteria.floor}</Caption1>
      </div>
      <div className={styles.walk}>
        {props.walkMinutes !== undefined && <div className={styles.number}>{props.walkMinutes}</div>}
        {props.walkMinutes !== undefined && <Caption1 className={styles.unit}>min walk</Caption1>}
      </div>
      <FaChevronRight aria-hidden="true" />
    </Button>
  )
}
