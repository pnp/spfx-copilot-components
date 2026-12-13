import * as React from "react"
import { Caption1, Subtitle2, makeStyles } from "@fluentui/react-components"

import { ccVars, ccVisualTokens } from "../../theme/tokens"

export type AnswerTone = "info" | "ok" | "warn" | "yes"

const useStyles = makeStyles({
  strip: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    padding: "14px 16px",
    borderRadius: ccVisualTokens.radiusL,
    border: `1px solid ${ccVars.line}`,
    backgroundColor: ccVars.plate,
  },
  ok: { backgroundColor: ccVars.leafSoft, color: ccVars.leafInk },
  warn: { backgroundColor: ccVars.amberSoft, color: ccVars.amberInk },
  yes: { backgroundColor: ccVars.coralSoft, color: ccVars.coralInk },
  icon: {
    width: "34px",
    height: "34px",
    borderRadius: "10px",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    backgroundColor: ccVars.ink,
    color: ccVars.white,
  },
  copy: { display: "flex", flexDirection: "column", gap: "3px" },
  title: { fontFamily: ccVisualTokens.fontDisplay, fontSize: "19px", fontWeight: 800 },
})

export interface IAnswerStripProps {
  tone: AnswerTone
  icon: React.ReactElement
  title: string
  detail?: string
}

export default function AnswerStrip(props: IAnswerStripProps): React.ReactElement {
  const styles = useStyles()
  const toneClass =
    props.tone === "ok"
      ? styles.ok
      : props.tone === "warn"
        ? styles.warn
        : props.tone === "yes"
          ? styles.yes
          : ""
  return (
    <div className={`${styles.strip} ${toneClass}`} role={props.tone === "warn" || props.tone === "yes" ? "alert" : "status"}>
      <div className={styles.icon}>{props.icon}</div>
      <div className={styles.copy}>
        <Subtitle2 className={styles.title}>{props.title}</Subtitle2>
        {props.detail && <Caption1>{props.detail}</Caption1>}
      </div>
    </div>
  )
}
