import * as React from "react"
import {
  Button,
  Caption1,
  Skeleton,
  SkeletonItem,
  Subtitle2,
  makeStyles,
  tokens,
} from "@fluentui/react-components"

import { useDataQuery } from "../../hooks/useDataQuery"
import { getDataService, getOpenStatus } from "../../services"
import { ccVars, ccVisualTokens } from "../../theme/tokens"
import FoodThumb from "./FoodThumb"
import FoodImage from "./FoodImage"
import StatusLine from "./StatusLine"

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: 0,
    height: "100%",
    overflowY: "auto",
    padding: "14px 12px",
    borderRadius: 0,
    backgroundColor: ccVars.glass,
  },
  header: {
    display: "flex",
    alignItems: "baseline",
    gap: "8px",
    margin: "2px 6px 14px",
  },
  headerTitle: {
    margin: 0,
    fontFamily: ccVisualTokens.fontDisplay,
    fontSize: "17px",
    fontWeight: 850,
    fontStretch: "115%",
    letterSpacing: "-0.01em",
  },
  headerCount: {
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "11px",
    color: ccVars.muted,
  },
  item: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: "46px minmax(0, 1fr) 40px",
    alignItems: "center",
    gap: tokens.spacingHorizontalS,
    width: "100%",
    textAlign: "left",
    justifyContent: "stretch",
    padding: "9px 10px 9px 9px",
    marginBottom: "8px",
    borderRadius: "16px",
    border: `1px solid ${ccVars.railBorder}`,
    backgroundColor: ccVars.railGlass,
    transitionProperty: "background-color, box-shadow, transform",
    transitionDuration: "150ms",
    transitionTimingFunction: "ease",
    ":hover": {
      backgroundColor: ccVars.plate,
      boxShadow: tokens.shadow4,
      transform: "translateY(-1px)",
    },
    "@media (prefers-reduced-motion: reduce)": {
      transitionProperty: "none",
      transform: "none",
    },
  },
  selected: {
    boxShadow: `${ccVisualTokens.shadowRaised}, inset 4px 0 0 ${ccVars.accent}`,
    backgroundColor: ccVars.plate,
    borderTopColor: ccVars.accent,
    borderRightColor: ccVars.accent,
    borderBottomColor: ccVars.accent,
    borderLeft: `5px solid ${ccVars.accent}`,
    paddingLeft: "5px",
    transform: "translateY(-1px)",
    ":hover": {
      backgroundColor: ccVars.plate,
      boxShadow: `${ccVisualTokens.shadowRaised}, inset 4px 0 0 ${ccVars.accent}`,
      transform: "translateY(-2px)",
    },
  },
  selectionBar: {
    position: "absolute",
    left: 0,
    top: "12px",
    bottom: "12px",
    width: "5px",
    borderRadius: "0 4px 4px 0",
    backgroundColor: ccVars.accent,
    pointerEvents: "none",
  },
  selectedTitle: {
    color: ccVars.text,
    fontWeight: 700,
  },
  copy: {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalXXS,
  },
  title: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "13.5px",
    fontWeight: 700,
  },
  status: {
    minWidth: 0,
    overflow: "hidden",
  },
  inactive: { opacity: 0.6 },
  walk: {
    width: "40px",
    height: "40px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "12px",
    backgroundColor: ccVars.accentSoft,
    color: ccVars.accentInk,
  },
  walkNumber: {
    fontFamily: ccVisualTokens.fontDisplay,
    fontSize: "15px",
    fontWeight: 850,
    lineHeight: 1,
  },
  walkUnit: {
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "9px",
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: ccVars.accentInk,
    opacity: 0.78,
  },
})

export interface ICafeteriaRailProps {
  activeCafeteriaId?: string
  onOpen: (cafeteriaId: string) => void
}

export default function CafeteriaRail(props: ICafeteriaRailProps): React.ReactElement {
  const styles = useStyles()
  const cafeterias = useDataQuery(() => getDataService().listCafeterias(), [])
  const nearest = useDataQuery(
    () => getDataService().findNearestCafeteria({ fromBuilding: "Building 4", openNow: false }),
    [],
  )
  const menus = useDataQuery(
    async () => {
      const values = await Promise.all(
        (cafeterias.data ?? []).map(async (cafeteria) => ({
          cafeteriaId: cafeteria.id,
          menu: await getDataService().getMenu({ cafeteriaId: cafeteria.id }),
        })),
      )
      return values
    },
    [cafeterias.data],
  )

  const openCount = (cafeterias.data ?? []).filter((cafeteria) =>
    getOpenStatus(cafeteria).isOpen,
  ).length

  return (
    <div className={styles.root} aria-label="Cafeterias">
      <div className={styles.header}>
        <Subtitle2 className={styles.headerTitle}>Cafeterias</Subtitle2>
        <Caption1 className={styles.headerCount}>{openCount} open</Caption1>
      </div>
      {(cafeterias.loading || menus.loading) && (
        <Skeleton aria-label="Loading cafeterias">
          {[0, 1, 2].map((value) => (
            <SkeletonItem key={value} style={{ height: "68px", borderRadius: ccVisualTokens.radiusM }} />
          ))}
        </Skeleton>
      )}
      {(cafeterias.data ?? []).map((cafeteria) => {
        const menu = menus.data?.find((entry) => entry.cafeteriaId === cafeteria.id)?.menu
        const item = menu?.items.find((entry) => entry.isSpecial) ?? menu?.items[0]
        const selected = cafeteria.id === props.activeCafeteriaId
        return (
          <Button
            key={cafeteria.id}
            appearance="transparent"
            className={`${styles.item} ${selected ? styles.selected : ""} ${cafeteria.isActive ? "" : styles.inactive}`}
            aria-current={selected ? "true" : undefined}
            disabled={!cafeteria.isActive}
            onClick={() => props.onOpen(cafeteria.id)}
          >
            {selected && <span className={styles.selectionBar} aria-hidden="true" />}
            {item
              ? <FoodThumb item={item} size={46} />
              : <FoodImage name={cafeteria.title} imageUrl={cafeteria.imageUrl} width={46} height={46} />}
            <div className={styles.copy}>
              <Caption1 className={`${styles.title} ${selected ? styles.selectedTitle : ""}`}>
                {cafeteria.title}
              </Caption1>
              <div className={styles.status}>
                <StatusLine cafeteria={cafeteria} />
              </div>
            </div>
            <div className={styles.walk}>
              <Caption1 className={styles.walkNumber}>
                {nearest.data?.find((entry) => entry.cafeteria.id === cafeteria.id)?.walkMinutes ?? "·"}
              </Caption1>
              <Caption1 className={styles.walkUnit}>min</Caption1>
            </div>
          </Button>
        )
      })}
    </div>
  )
}
