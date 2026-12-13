import * as React from "react"
import {
  Button,
  Caption1,
  Subtitle2,
  Text,
  Title2,
  makeStyles,
  tokens,
} from "@fluentui/react-components"
import {
  FaArrowRight,
  FaClock,
  FaEnvelope,
  FaPhone,
} from "react-icons/fa6"
import { Fade } from "@fluentui/react-motion-components-preview"

import { WEEKDAY_LABEL, WEEKDAY_ORDER } from "../../models"
import {
  getDataService,
  getOpenStatus,
  todayWeekdayInZone,
} from "../../services"
import { useDataQuery } from "../../hooks/useDataQuery"
import { minutesInZone } from "../../services/openStatus"
import { ccVars, ccVisualTokens } from "../../theme/tokens"
import ErrorState from "../common/ErrorState"
import LoadingState from "../common/LoadingState"
import AnswerStrip from "../tools/AnswerStrip"
import StatusLine from "../tools/StatusLine"

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalL,
  },
  identity: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  title: {
    fontFamily: ccVisualTokens.fontDisplay,
    fontWeight: 850,
    fontSize: "24px",
    fontStretch: "115%",
    letterSpacing: "-0.015em",
    lineHeight: 1.1,
  },
  location: { color: ccVars.muted },
  sections: {
    display: "grid",
    gridTemplateColumns: "1fr",
    gap: "8px",
    "@container (min-width: 640px)": {
      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    },
  },
  section: {
    padding: "12px 14px",
    border: `1px solid ${ccVars.line}`,
    borderRadius: ccVisualTokens.radiusL,
    backgroundColor: ccVars.plate,
  },
  focused: {
    boxShadow: `0 0 0 2px ${ccVars.accent}`,
    border: "1px solid transparent",
  },
  eyebrow: {
    color: ccVars.muted,
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "10.5px",
    fontWeight: 600,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
  },
  hours: {
    display: "flex",
    flexDirection: "column",
    marginTop: "6px",
  },
  hoursRow: {
    display: "grid",
    gridTemplateColumns: "minmax(70px, 1fr) auto",
    gap: tokens.spacingHorizontalM,
    padding: "6px 0",
    borderBottom: `1px solid ${ccVars.line}`,
  },
  lastHoursRow: { borderBottom: "none" },
  today: {
    color: ccVars.text,
    fontWeight: 700,
  },
  muted: { color: ccVars.muted },
  facilities: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "12px",
    marginTop: "10px",
  },
  actions: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "2px",
  },
  primary: {
    minHeight: "44px",
    borderRadius: tokens.borderRadiusCircular,
    fontWeight: 600,
  },
  arrow: {
    width: "20px",
    height: "20px",
    display: "inline-grid",
    placeItems: "center",
    marginLeft: "6px",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: ccVars.lime,
    color: ccVars.ink,
  },
  secondary: {
    minHeight: "44px",
    borderRadius: tokens.borderRadiusCircular,
  },
})

function formatTime(time: string): string {
  const [hourText, minute] = time.split(":")
  const hour = Number(hourText)
  return `${hour % 12 || 12}${minute !== "00" ? `:${minute}` : ""} ${hour >= 12 ? "PM" : "AM"}`
}

function closeMessage(
  hours: [string, string] | undefined,
  timeZone: string,
): { title: string; detail?: string } {
  if (!hours) return { title: "Closed today" }
  const now = new Date()
  const [hour, minute] = hours[1].split(":").map(Number)
  const remaining = Math.max(0, hour * 60 + minute - minutesInZone(now, timeZone))
  if (remaining === 0) return { title: "Closed for today" }
  const duration = remaining >= 60
    ? `${Math.floor(remaining / 60)}h${remaining % 60 ? ` ${remaining % 60}m` : ""} from now.`
    : `${remaining}m from now.`
  return { title: `Closes at ${formatTime(hours[1])} today`, detail: duration }
}

export interface ICafeteriaDetailsViewProps {
  cafeteriaId: string
  onViewMenu: (cafeteriaId: string) => void
}

export default function CafeteriaDetailsView(
  props: ICafeteriaDetailsViewProps,
): React.ReactElement {
  const styles = useStyles()
  const query = useDataQuery(
    () => getDataService().getCafeteriaDetails({ cafeteriaId: props.cafeteriaId }),
    [props.cafeteriaId],
  )
  const cafeteria = query.data

  if (query.loading) return <LoadingState rows={4} />
  if (query.error) return <ErrorState message="The cafeteria details could not be loaded." />
  if (!cafeteria) return <ErrorState title="Not found" message="This cafeteria could not be found." />

  const today = todayWeekdayInZone(cafeteria.timeZone)
  const todayHours = cafeteria.openingHours[today]
  const status = getOpenStatus(cafeteria)
  const answer = closeMessage(todayHours, cafeteria.timeZone)
  const facilities = [
    "Cashless",
    "Barista bar",
    "Quiet zone",
    "Wheelchair accessible",
  ]

  return (
    <Fade visible appear key={cafeteria.id}>
      <div className={styles.root}>
        <AnswerStrip
          tone={status.closureNotice ? "warn" : "info"}
          icon={<FaClock />}
          title={status.closureNotice ?? answer.title}
          detail={status.closureNotice ? undefined : answer.detail}
        />

        <div className={styles.identity}>
          <Title2 className={styles.title}>{cafeteria.title}</Title2>
          <StatusLine cafeteria={cafeteria} />
          <Caption1 className={styles.location}>
            {cafeteria.building} · Floor {cafeteria.floor}
          </Caption1>
        </div>

        <div className={styles.sections}>
          <div className={`${styles.section} ${styles.focused}`}>
            <Subtitle2 className={styles.eyebrow}>Hours</Subtitle2>
            <div className={styles.hours}>
              {[today, ...WEEKDAY_ORDER.filter((weekday) => weekday !== today)].map((weekday, index) => {
                const hours = cafeteria.openingHours[weekday]
                const isToday = weekday === today
                return (
                  <div
                    key={weekday}
                    className={`${styles.hoursRow} ${isToday ? styles.today : styles.muted} ${index === WEEKDAY_ORDER.length - 1 ? styles.lastHoursRow : ""}`}
                  >
                    <Text>{isToday ? "Today" : WEEKDAY_LABEL[weekday].slice(0, 3)}</Text>
                    <Text>{hours ? `${formatTime(hours[0])} – ${formatTime(hours[1])}` : "Closed"}</Text>
                  </div>
                )
              })}
            </div>
          </div>

          <div className={styles.section}>
            <Subtitle2 className={styles.eyebrow}>Payment methods</Subtitle2>
            <div className={styles.hours}>
              {cafeteria.paymentMethods.map((method) => (
                <Text key={method}>{method}</Text>
              ))}
            </div>
          </div>

          <div className={styles.section}>
            <Subtitle2 className={styles.eyebrow}>Facilities</Subtitle2>
            <div className={styles.facilities}>
              {facilities.map((facility) => (
                <Text key={facility}>{facility}</Text>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.actions}>
          <Button
            className={styles.primary}
            appearance="primary"
            iconPosition="after"
            icon={<span className={styles.arrow}><FaArrowRight /></span>}
            onClick={() => props.onViewMenu(cafeteria.id)}
          >
            See today&apos;s menu
          </Button>
          <Button className={styles.secondary} icon={<FaPhone />} disabled>
            Call
          </Button>
          <Button className={styles.secondary} as="a" href={`mailto:${cafeteria.contactEmail}`} icon={<FaEnvelope />}>
            Email
          </Button>
        </div>
      </div>
    </Fade>
  )
}
