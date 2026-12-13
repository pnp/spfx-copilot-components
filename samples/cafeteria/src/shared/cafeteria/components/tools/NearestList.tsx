import * as React from "react"
import {
  Caption1,
  List,
  ListItem,
  Text,
  makeStyles,
  tokens,
} from "@fluentui/react-components"

import type { INearbyCafeteria } from "../../models"
import { getOpenStatus } from "../../services"
import { ccVars, ccVisualTokens } from "../../theme/tokens"
import StatusLine from "./StatusLine"

const useStyles = makeStyles({
  list: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: 0,
    listStyleType: "none",
  },
  item: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 68px",
    alignItems: "center",
    gap: tokens.spacingHorizontalM,
    padding: "12px 16px",
    borderRadius: ccVisualTokens.radiusL,
    border: `1px solid ${ccVars.line}`,
    backgroundColor: ccVars.plate,
    cursor: "pointer",
    ":hover": { boxShadow: tokens.shadow4 },
  },
  closest: {
    boxShadow: `0 0 0 2px ${ccVars.leaf}`,
    border: "1px solid transparent",
  },
  closed: { opacity: 0.62 },
  details: { display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 },
  title: { fontSize: "15px", fontWeight: 700, color: ccVars.text },
  flag: {
    width: "fit-content",
    padding: "3px 9px",
    marginBottom: "4px",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: ccVars.leaf,
    color: ccVars.white,
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "10px",
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  },
  location: { color: ccVars.muted, fontSize: "12px" },
  walk: { textAlign: "right" },
  minutes: {
    fontFamily: ccVisualTokens.fontDisplay,
    fontSize: "24px",
    lineHeight: 1,
    fontWeight: 850,
    fontStretch: "115%",
  },
  unit: {
    color: ccVars.muted,
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "10px",
    fontWeight: 500,
    letterSpacing: "0.06em",
  },
})

export interface INearestListProps {
  items: INearbyCafeteria[]
  onOpen: (cafeteriaId: string) => void
}

export default function NearestList(props: INearestListProps): React.ReactElement {
  const styles = useStyles()
  return (
    <List className={styles.list} navigationMode="items" aria-label="Cafeterias by walking time">
      {props.items.map((entry, index) => {
        const open = getOpenStatus(entry.cafeteria).isOpen
        return (
          <ListItem
            key={entry.cafeteria.id}
            value={entry.cafeteria.id}
            className={`${styles.item} ${index === 0 ? styles.closest : ""} ${open ? "" : styles.closed}`}
            onAction={() => props.onOpen(entry.cafeteria.id)}
          >
            <div className={styles.details}>
              {index === 0 && <Caption1 className={styles.flag}>Closest</Caption1>}
              <Text className={styles.title}>{entry.cafeteria.title}</Text>
              <StatusLine cafeteria={entry.cafeteria} />
              <Caption1 className={styles.location}>{entry.cafeteria.building} · Floor {entry.cafeteria.floor}</Caption1>
            </div>
            <div className={styles.walk}>
              <div className={styles.minutes}>{entry.walkMinutes}</div>
              <Caption1 className={styles.unit}>min walk</Caption1>
            </div>
          </ListItem>
        )
      })}
    </List>
  )
}
