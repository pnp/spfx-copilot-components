import * as React from "react"
import {
  Badge,
  Button,
  Card,
  CardFooter,
  CardHeader,
  CardPreview,
  Caption1,
  Dropdown,
  Label,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Skeleton,
  SkeletonItem,
  Subtitle2,
  Switch,
  Text,
  ToggleButton,
  Title3,
  makeStyles,
  tokens,
} from "@fluentui/react-components"
import {
  FaCalendarDays,
  FaArrowRight,
  FaCheck,
  FaCircleExclamation,
  FaQuestion,
  FaTriangleExclamation,
} from "react-icons/fa6"

import { useDataQuery } from "../../hooks/useDataQuery"
import type {
  IDishRating,
  IFindNearestCafeteriaArgs,
  IGetDishDetailsArgs,
  IGetTodaysSpecialsArgs,
  IGetWeeklyMenuArgs,
  IMenuItem,
  IRateDishArgs,
  ISuggestLunchArgs,
} from "../../models"
import { getDataService, getOpenStatus, todayIsoDateInZone } from "../../services"
import { getMealServiceStatus } from "../../services/servingWindows"
import AllergyDisclaimer from "../common/AllergyDisclaimer"
import ErrorState from "../common/ErrorState"
import DietaryBadge from "../menu/DietaryBadge"
import MenuItemCard from "../menu/MenuItemCard"
import DishTile from "../menu/DishTile"
import AllergenGrid, { CAFETERIA_ALLERGEN_LABELS } from "./AllergenGrid"
import FoodThumb from "./FoodThumb"
import HeroFoodImage from "./HeroFoodImage"
import NearestList from "./NearestList"
import RatingInput from "./RatingInput"
import AnswerStrip from "./AnswerStrip"
import VegMark from "./VegMark"
import SectionHeader from "./SectionHeader"
import { ccVars, ccVisualTokens } from "../../theme/tokens"

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalL,
  },
  heading: {
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalS,
  },
  section: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalS,
  },
  week: {
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(140px, 1fr))",
    gap: tokens.spacingHorizontalS,
    overflowX: "auto",
    paddingBottom: tokens.spacingVerticalXS,
  },
  weekCard: {
    minHeight: "210px",
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusXLarge,
  },
  today: {
    backgroundColor: tokens.colorBrandBackground2,
    boxShadow: tokens.shadow4,
  },
  stack: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalXS,
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: tokens.spacingHorizontalM,
    flexWrap: "wrap",
  },
  tags: { display: "flex", flexWrap: "wrap", gap: tokens.spacingHorizontalXS },
  recommendation: {
    display: "grid",
    gridTemplateColumns: "minmax(260px, 0.8fr) minmax(220px, 1fr)",
    gap: tokens.spacingHorizontalL,
    alignItems: "start",
    "@media (max-width: 620px)": { gridTemplateColumns: "1fr" },
  },
  reason: {
    display: "flex",
    alignItems: "flex-start",
    gap: tokens.spacingHorizontalS,
  },
  check: { color: tokens.colorPaletteGreenForeground1, flexShrink: 0 },
  actions: {
    display: "flex",
    gap: tokens.spacingHorizontalS,
    flexWrap: "wrap",
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalS,
  },
  controls: {
    display: "flex",
    alignItems: "end",
    gap: tokens.spacingHorizontalM,
    flexWrap: "wrap",
  },
  control: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalXXS,
  },
  specialGrid: {
    display: "flex",
    gap: "10px",
    overflowX: "auto",
    paddingBottom: "4px",
    scrollSnapType: "x mandatory",
  },
  ratingCard: {
    width: "100%",
    maxWidth: "none",
    border: "none",
    backgroundColor: "transparent",
    boxShadow: "none",
  },
  ratingSummary: {
    display: "flex",
    alignItems: "center",
    gap: "18px",
    padding: "20px 18px",
    borderRadius: "14px",
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  ratingSummaryCopy: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  ratingSummaryTitle: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    fontSize: "22px",
    fontWeight: 700,
  },
  ratingContent: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "14px",
    padding: "24px 12px 8px",
  },
  ratingEyebrow: {
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: "13px",
    fontWeight: 600,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    color: tokens.colorNeutralForeground2,
  },
  ratingWord: {
    fontSize: "25px",
    fontWeight: 700,
    color: tokens.colorNeutralForeground1,
  },
  ratingTags: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: "10px",
  },
  ratingTag: {
    minHeight: "44px",
    padding: "5px 18px",
    borderRadius: tokens.borderRadiusCircular,
  },
  saveRating: {
    minHeight: "64px",
    padding: "12px 22px",
    borderRadius: tokens.borderRadiusCircular,
    fontSize: "20px",
    fontWeight: 650,
    backgroundColor: tokens.colorNeutralForeground1,
    color: tokens.colorNeutralBackground1,
  },
  saveArrow: {
    width: "34px",
    height: "34px",
    display: "inline-grid",
    placeItems: "center",
    marginLeft: "8px",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorPaletteLightGreenBackground2,
    color: tokens.colorNeutralForeground1,
  },
  hero: {
    overflow: "hidden",
    borderRadius: tokens.borderRadiusXLarge,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  heroMedia: {
    position: "relative",
    height: "210px",
    minHeight: "210px",
    maxHeight: "210px",
    overflow: "hidden",
    backgroundColor: tokens.colorNeutralBackground3,
    "@media (min-width: 900px)": {
      height: "240px",
      minHeight: "240px",
      maxHeight: "240px",
    },
  },
  heroImage: {
    display: "block",
    width: "100%",
    height: "100%",
    minHeight: 0,
    maxHeight: "100%",
    objectFit: "cover",
  },
  heroBody: {
    padding: tokens.spacingHorizontalL,
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalS,
  },
  displayHeadline: {
    fontFamily: ccVisualTokens.fontDisplay,
    fontSize: "30px",
    fontWeight: 850,
    fontStretch: "118%",
    letterSpacing: "-0.02em",
    lineHeight: 1.02,
  },
  highlight: {
    padding: "0 0.18em",
    borderRadius: "0.18em",
    backgroundColor: ccVars.lime,
    color: ccVars.ink,
  },
  keyFigures: {
    display: "flex",
    gap: "16px",
    flexWrap: "wrap",
    marginTop: "4px",
  },
  keyFigure: {
    display: "flex",
    flexDirection: "column",
    gap: "1px",
    color: ccVars.muted,
    fontSize: "11px",
  },
  keyValue: {
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "15px",
    fontWeight: 600,
    color: ccVars.text,
  },
  reasonPanel: {
    position: "absolute",
    right: tokens.spacingHorizontalM,
    top: tokens.spacingVerticalM,
    maxWidth: "260px",
    padding: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow16,
    width: "fit-content",
    height: "auto",
    display: "block",
  },
  priceTag: {
    position: "absolute",
    left: tokens.spacingHorizontalM,
    bottom: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalS,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    boxShadow: tokens.shadow8,
    width: "fit-content",
    height: "auto",
    display: "block",
  },
  empty: {
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXL}`,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground2,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: tokens.spacingVerticalS,
  },
  skeleton: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: tokens.spacingHorizontalM,
  },
  skeletonBlock: { height: "116px", borderRadius: tokens.borderRadiusLarge },
  daySelector: {
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(92px, 1fr))",
    gap: "6px",
    overflowX: "auto",
    paddingBottom: tokens.spacingVerticalXS,
  },
  dayButton: {
    minWidth: 0,
    minHeight: "86px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "1px",
    borderRadius: "12px",
    backgroundColor: ccVars.plate,
    border: `1px solid ${ccVars.line}`,
  },
  selectedDay: {
    backgroundColor: ccVars.ink,
    color: ccVars.white,
    border: `1px solid ${ccVars.ink}`,
  },
  dayNumber: {
    fontFamily: ccVisualTokens.fontDisplay,
    fontSize: "22px",
    lineHeight: 1.1,
    fontWeight: 850,
    fontStretch: "115%",
  },
  dayLabel: {
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "10px",
    fontWeight: 600,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
  },
  dayGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: tokens.spacingHorizontalM,
  },
})

function ToolHeading(props: {
  icon: React.ReactElement
  title: string
  subtitle?: string
}): React.ReactElement {
  const styles = useStyles()
  return (
    <div>
      <div className={styles.heading}>
        {props.icon}
        <Subtitle2>{props.title}</Subtitle2>
      </div>
      {props.subtitle && <Caption1>{props.subtitle}</Caption1>}
    </div>
  )
}

function LoadingView(): React.ReactElement {
  const styles = useStyles()
  return (
    <Skeleton className={styles.skeleton} aria-label='Loading'>
      <SkeletonItem shape='rectangle' className={styles.skeletonBlock} />
      <SkeletonItem shape='rectangle' className={styles.skeletonBlock} />
      <SkeletonItem shape='rectangle' className={styles.skeletonBlock} />
    </Skeleton>
  )
}

function EmptyView(props: {
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}): React.ReactElement {
  const styles = useStyles()
  return (
    <div className={styles.empty}>
      <Title3>{props.title}</Title3>
      <Text>{props.description}</Text>
      {props.actionLabel && props.onAction && (
        <Button onClick={props.onAction}>{props.actionLabel}</Button>
      )}
    </div>
  )
}

function QueryState(props: {
  loading: boolean
  error?: Error
}): React.ReactElement | undefined {
  if (props.loading) return <LoadingView />
  if (props.error) return <ErrorState message={props.error.message} />
  return undefined
}

function ItemBadges(props: { item: IMenuItem }): React.ReactElement {
  const styles = useStyles()
  return (
    <div className={styles.tags}>
      {props.item.isSpecial && (
        <Badge appearance='filled' color='warning' size='small'>
          Chef&apos;s special
        </Badge>
      )}
      {props.item.isSoldOut && (
        <Badge appearance='tint' color='danger' size='small'>
          Sold out
        </Badge>
      )}
      {props.item.dietaryTags.map((tag) => (
        <DietaryBadge key={tag} tag={tag} />
      ))}
    </div>
  )
}

export function WeeklyMenuView(props: {
  args: IGetWeeklyMenuArgs
  onSelectDay: (cafeteriaId: string, date: string) => void
}): React.ReactElement {
  const styles = useStyles()
  const [selectedDay, setSelectedDay] = React.useState(0)
  const { data, loading, error } = useDataQuery(
    () => getDataService().getWeeklyMenu(props.args),
    [props.args.cafeteriaId, props.args.weekStart, props.args.mealPeriod],
  )
  const cafeterias = useDataQuery(() => getDataService().listCafeterias(), [])
  const state = QueryState({
    loading: loading || cafeterias.loading,
    error: error ?? cafeterias.error,
  })
  if (state) return state
  const cafeteria = cafeterias.data?.find(
    (entry) => entry.id === props.args.cafeteriaId,
  )
  const day = data?.[selectedDay]

  return (
    <div className={styles.root}>
      <ToolHeading
        icon={<FaCalendarDays />}
        title={`Weekly ${props.args.mealPeriod ?? "menu"}`}
        subtitle={cafeteria?.title}
      />
      <div
        className={styles.daySelector}
        role='group'
        aria-label='Choose menu day'
      >
        {data?.map((entry, index) => (
          <ToggleButton
            key={entry.date}
            className={`${styles.dayButton} ${selectedDay === index ? styles.selectedDay : ""}`}
            checked={selectedDay === index}
            onClick={() => setSelectedDay(index)}
          >
            <Caption1 className={styles.dayLabel}>
              {cafeteria && entry.date === todayIsoDateInZone(cafeteria.timeZone)
                ? "Today"
                : new Date(`${entry.date}T00:00:00`).toLocaleDateString(
                    undefined,
                    { weekday: "short" },
                  )}
            </Caption1>
            <Text className={styles.dayNumber}>
              {new Date(`${entry.date}T00:00:00`).getDate()}
            </Text>
            <Caption1>
              {entry.published
                ? `${entry.items.length} dishes`
                : "Not published"}
            </Caption1>
          </ToggleButton>
        ))}
      </div>
      {day && (
        <Card>
          <CardHeader
            header={
              <Subtitle2>
                {new Date(`${day.date}T00:00:00`).toLocaleDateString(
                  undefined,
                  { weekday: "long", month: "short", day: "numeric" },
                )}
              </Subtitle2>
            }
            description={
              <Caption1>{props.args.mealPeriod ?? "Lunch"}</Caption1>
            }
          />
          {!day.published ? (
            <EmptyView
              title='Not published yet'
              description='This menu is not available to employees yet.'
              actionLabel='View day'
              onAction={() =>
                props.onSelectDay(props.args.cafeteriaId, day.date)
              }
            />
          ) : (
            <>
              <div className={styles.dayGrid}>
                {day.items.map((item) => (
                  <MenuItemCard key={item.id} item={item} />
                ))}
              </div>
              <Button
                appearance='subtle'
                onClick={() =>
                  props.onSelectDay(props.args.cafeteriaId, day.date)
                }
              >
                Open full day menu
              </Button>
            </>
          )}
        </Card>
      )}
    </div>
  )
}

export function SuggestLunchView(props: {
  args: ISuggestLunchArgs
  onViewDishDetails: (menuItemId: string) => void
}): React.ReactElement {
  const styles = useStyles()
  const [excluded, setExcluded] = React.useState<string[]>([
    ...(props.args.excludeDishIds ?? []),
  ])
  const query = { ...props.args, excludeDishIds: excluded }
  const { data, loading, error } = useDataQuery(
    () => getDataService().suggestLunch(query),
    [JSON.stringify(query)],
  )
  const state = QueryState({ loading, error })
  if (state) return state
  if (!data) {
    return (
      <EmptyView
        title='No lunch matches right now'
        description='Nothing matching is open for at least another 20 minutes. Widen the dietary or price filters, then try again.'
        actionLabel={
          excluded.length > 0 ? "See all suggestions again" : undefined
        }
        onAction={excluded.length > 0 ? () => setExcluded([]) : undefined}
      />
    )
  }

  return (
    <div className={styles.root}>
      <Card className={styles.hero}>
        <CardPreview className={styles.heroMedia}>
          <HeroFoodImage item={data.item} />
        </CardPreview>
        <CardHeader
          header={
            <div className={styles.heading}>
              <VegMark item={data.item} />
              <Title3>{data.item.title}</Title3>
            </div>
          }
          description={<Caption1>{data.item.description}</Caption1>}
        />
        <CardFooter>
          <div className={styles.heroBody}>
          <Caption1 className={styles.dayLabel}>Try this today</Caption1>
          <ItemBadges item={data.item} />
          <div className={styles.stack}>
            {data.reasons.map((reason) => (
              <div key={reason} className={styles.reason}>
                <FaCheck className={styles.check} />
                <Caption1>{reason}</Caption1>
              </div>
            ))}
          </div>
          <Caption1>{data.cafeteria.title} · ₹{data.item.price}</Caption1>
          <div className={styles.actions}>
            <Button
              appearance='primary'
              icon={<FaArrowRight />}
              onClick={() =>
                setExcluded((current) => current.concat(data.item.id))
              }
            >
              Suggest another
            </Button>
            <Button onClick={() => props.onViewDishDetails(data.item.id)}>
              Allergens &amp; details
            </Button>
          </div>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}

export function DishDetailsView(props: {
  args: IGetDishDetailsArgs
}): React.ReactElement {
  const styles = useStyles()
  const dependency = JSON.stringify(props.args)
  const { data, loading, error } = useDataQuery(
    () => getDataService().getDishDetails(props.args),
    [dependency],
  )
  const state = QueryState({ loading, error })
  if (state) return state
  if (!data?.length) {
    return (
      <EmptyView
        title='Dish not found'
        description='Try another dish name or include its cafeteria.'
      />
    )
  }

  return (
    <div className={styles.root}>
      {data.length > 1 && (
        <MessageBar intent='info'>
          <MessageBarBody>
            <MessageBarTitle>Choose the matching dish</MessageBarTitle>
            This dish appears in more than one cafeteria.
          </MessageBarBody>
        </MessageBar>
      )}
      {data.map((item) => {
        const allergen = props.args.allergen
        const contains = allergen
          ? Boolean(item.allergens?.includes(allergen))
          : false
        const confirmedFree = allergen && item.allergensConfirmed && !contains
        const answer = allergen
          ? contains
            ? `Contains ${CAFETERIA_ALLERGEN_LABELS[allergen].toLowerCase()}`
            : confirmedFree
              ? `Free from ${CAFETERIA_ALLERGEN_LABELS[allergen].toLowerCase()}`
              : `${CAFETERIA_ALLERGEN_LABELS[allergen]} are not listed for this dish`
          : undefined
        return (
          <Card key={item.id} className={styles.hero}>
            {answer && (
              <AnswerStrip
                tone={contains ? "yes" : confirmedFree ? "ok" : "warn"}
                icon={
                  contains ? (
                    <FaTriangleExclamation />
                  ) : confirmedFree ? (
                    <FaCheck />
                  ) : (
                    <FaQuestion />
                  )
                }
                title={answer}
                detail={`${item.title} on today's published menu`}
              />
            )}
            <CardPreview className={styles.heroMedia}>
              <HeroFoodImage item={item} />
            </CardPreview>
            <CardHeader
              header={
                <div className={styles.heading}>
                  <VegMark item={item} />
                  <Title3>{item.title}</Title3>
                </div>
              }
              description={<Caption1>{item.description}</Caption1>}
            />
            <CardFooter>
              <div className={styles.heroBody}>
              <ItemBadges item={item} />
              <div className={styles.keyFigures}>
                <div className={styles.keyFigure}>
                  <span className={styles.keyValue}>
                    {item.calories ?? "—"}
                  </span>
                  kcal
                </div>
                <div className={styles.keyFigure}>
                  <span className={styles.keyValue}>
                    ★ {item.averageRating?.toFixed(1) ?? "—"}
                  </span>
                  rating
                </div>
                <div className={styles.keyFigure}>
                  <span className={styles.keyValue}>{item.mealPeriod}</span>
                  serving now
                </div>
              </div>
              <SectionHeader
                label='Allergens'
                action={
                  <Caption1>
                    {item.allergensConfirmed
                      ? "Confirmed by kitchen"
                      : "Not yet confirmed"}
                  </Caption1>
                }
              />
              <AllergenGrid item={item} highlightedAllergen={allergen} />
              <div className={styles.section}>
                <Subtitle2>Ingredients</Subtitle2>
                <Caption1>
                  {item.ingredients?.join(", ") || "Not listed"}
                </Caption1>
              </div>
              <AllergyDisclaimer />
              </div>
            </CardFooter>
          </Card>
        )
      })}
    </div>
  )
}

export function NearestCafeteriaView(props: {
  args: IFindNearestCafeteriaArgs
  onOpenMenu: (cafeteriaId: string) => void
}): React.ReactElement {
  const styles = useStyles()
  const [fromBuilding, setFromBuilding] = React.useState(
    props.args.fromBuilding ?? "",
  )
  const [openNow, setOpenNow] = React.useState(props.args.openNow !== false)
  const [showPicker, setShowPicker] = React.useState(!props.args.fromBuilding)
  const { data, loading, error } = useDataQuery(
    () => getDataService().findNearestCafeteria({ fromBuilding, openNow }),
    [fromBuilding, openNow],
  )
  const buildings = useDataQuery(() => getDataService().listCafeterias(), [])
  const state = QueryState({
    loading: Boolean(fromBuilding && loading),
    error: error ?? buildings.error,
  })
  if (state) return state
  const buildingOptions = Array.from(
    new Set((buildings.data ?? []).map((entry) => entry.building)),
  )

  return (
    <div className={styles.root}>
      <SectionHeader
        label={
          fromBuilding ? `Walking from ${fromBuilding}` : "Nearest cafeterias"
        }
        action={
          <Button
            appearance='transparent'
            onClick={() => setShowPicker((value) => !value)}
          >
            Change
          </Button>
        }
      />
      {showPicker && (
        <div className={styles.controls}>
          <div className={styles.control}>
            <Label htmlFor='nearest-building'>Starting building</Label>
            <Dropdown
              id='nearest-building'
              placeholder='Choose a building'
              value={fromBuilding}
              selectedOptions={fromBuilding ? [fromBuilding] : []}
              onOptionSelect={(_, option) => {
                setFromBuilding(option.optionValue ?? "")
                setShowPicker(false)
              }}
            >
              {buildingOptions.map((building) => (
                <Option key={building} value={building}>
                  {building}
                </Option>
              ))}
            </Dropdown>
          </div>
          <Switch
            checked={openNow}
            onChange={(_, checked) => setOpenNow(checked.checked)}
            label='Open now'
          />
        </div>
      )}
      {!fromBuilding ? (
        <EmptyView
          title='Which building are you in?'
          description='Select a starting building to estimate walking time.'
        />
      ) : !data?.length ? (
        <EmptyView
          title='No cafeterias found'
          description='Try including closed cafeterias or select another building.'
        />
      ) : (
        <div className={styles.list}>
          <NearestList items={data.slice(0, 4)} onOpen={props.onOpenMenu} />
          <Caption1>Walking times are estimates.</Caption1>
        </div>
      )}
    </div>
  )
}

export function TodaysSpecialsView(props: {
  args: IGetTodaysSpecialsArgs
  onViewMenu: (cafeteriaId: string) => void
}): React.ReactElement {
  const styles = useStyles()
  const { data, loading, error } = useDataQuery(
    () => getDataService().getTodaysSpecials(props.args),
    [props.args.date, props.args.openNow],
  )
  const state = QueryState({ loading, error })
  if (state) return state
  if (!data?.length) {
    return (
      <EmptyView
        title='No specials published'
        description="Check a cafeteria's menu for today's available dishes."
      />
    )
  }
  const classified = data.map((special) => ({
    ...special,
    status: getMealServiceStatus(special.cafeteria, special.item.mealPeriod),
  }))
  const servingNow = classified.filter(({ status }) => status === "current")
  const laterToday = classified.filter(({ status }) => status === "upcoming")
  const unavailable = classified.filter(({ status }) => status === "finished" || status === "closed")

  return (
    <div className={styles.root}>
      <Caption1>{props.args.date ?? "Today"}</Caption1>
      <Text className={styles.displayHeadline}>
        What&apos;s for <span className={styles.highlight}>lunch</span>?
      </Text>
      <Caption1>
        {servingNow.length} chef&apos;s specials serving now ·{" "}
        {laterToday.length} more later today
      </Caption1>
      <SectionHeader label='Serving now' count={servingNow.length} />
      <div className={styles.specialGrid}>
        {servingNow.map(({ cafeteria, item }) => (
          <DishTile
            key={item.id}
            item={item}
            cafeteriaName={cafeteria.title}
            servingText='Serving now'
            onSelect={() => props.onViewMenu(cafeteria.id)}
          />
        ))}
      </div>
      {laterToday.length > 0 && (
        <>
          <SectionHeader label='Later today' count={laterToday.length} />
          <div className={styles.specialGrid}>
            {laterToday.map(({ cafeteria, item }) => (
              <DishTile
                key={item.id}
                item={item}
                cafeteriaName={cafeteria.title}
                servingText={item.mealPeriod}
                onSelect={() => props.onViewMenu(cafeteria.id)}
              />
            ))}
          </div>
        </>
      )}
      {unavailable.length > 0 && (
        <>
          <SectionHeader label='Finished or unavailable today' count={unavailable.length} />
          <div className={styles.specialGrid}>
            {unavailable.map(({ cafeteria, item, status }) => (
              <DishTile
                key={item.id}
                item={item}
                cafeteriaName={cafeteria.title}
                servingText={status === "finished" ? "Service finished" : "Closed today"}
                onSelect={() => props.onViewMenu(cafeteria.id)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export function RateDishView(props: {
  args: IRateDishArgs
}): React.ReactElement {
  const styles = useStyles()
  const [stars, setStars] = React.useState(props.args.stars ?? 0)
  const [saving, setSaving] = React.useState(false)
  const [receipt, setReceipt] = React.useState<IDishRating>()
  const [error, setError] = React.useState<Error>()
  const [quickTags, setQuickTags] = React.useState<string[]>([])
  const matches = useDataQuery(
    () =>
      getDataService().getDishDetails({
        menuItemId: props.args.menuItemId,
        dishName: props.args.dishName,
      }),
    [props.args.menuItemId, props.args.dishName],
  )
  const cafeterias = useDataQuery(() => getDataService().listCafeterias(), [])
  const state = QueryState({
    loading: matches.loading || cafeterias.loading,
    error: matches.error ?? cafeterias.error,
  })
  if (state) return state
  const item = matches.data?.[0]
  if (!item) {
    return (
      <EmptyView
        title='Dish not found'
        description="Choose a dish from today's published menu before rating it."
      />
    )
  }
  const cafeteria = cafeterias.data?.find(
    (entry) => entry.id === item.cafeteriaId,
  )

  const save = async (): Promise<void> => {
    if (stars < 1 || stars > 5) {
      setError(new Error("Choose a rating from 1 to 5 stars."))
      return
    }
    setSaving(true)
    setError(undefined)
    try {
      setReceipt(
        await getDataService().rateDish({
          menuItemId: item.id,
          dishName: props.args.dishName,
          stars,
        }),
      )
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error(String(caught)))
    } finally {
      setSaving(false)
    }
  }

  if (receipt) {
    return (
      <Card className={styles.ratingCard}>
        <AnswerStrip
          tone='ok'
          icon={<FaCheck />}
          title='Rating saved'
          detail={`You gave ${receipt.item.title} ${receipt.stars} stars. You can change it until midnight.`}
        />
        <Button appearance='subtle' onClick={() => setReceipt(undefined)}>
          Change rating
        </Button>
      </Card>
    )
  }

  return (
    <div className={styles.root}>
      <Card className={styles.ratingCard}>
        <div className={styles.ratingSummary}>
          <FoodThumb item={item} size={144} />
          <div className={styles.ratingSummaryCopy}>
            <div className={styles.ratingSummaryTitle}>
              <VegMark item={item} />
              <Text>{item.title}</Text>
            </div>
            <Caption1 style={{ fontSize: "17px" }}>
              {cafeteria?.title ?? "Cafeteria"} · {item.mealPeriod} today · ₹
              {item.price}
            </Caption1>
          </div>
        </div>
        <div className={styles.ratingContent}>
          <Caption1 className={styles.ratingEyebrow}>How was it?</Caption1>
          <RatingInput
            itemName={item.title}
            value={stars}
            disabled={saving}
            onChange={(value) => {
              setStars(value)
              setReceipt(undefined)
            }}
          />
          <Text className={styles.ratingWord}>
            {stars > 0
              ? [
                  "",
                  "Not for me",
                  "Could be better",
                  "Good",
                  "Really good",
                  "Loved it",
                ][Math.round(stars)]
              : "Choose a rating"}
          </Text>
          <div
            className={styles.ratingTags}
            role='group'
            aria-label='Rating notes'
          >
            {[
              "Tasty",
              "Good portion",
              "Hot and fresh",
              "Too spicy",
              "Too oily",
            ].map((tag) => (
              <ToggleButton
                key={tag}
                className={styles.ratingTag}
                checked={quickTags.includes(tag)}
                onClick={() =>
                  setQuickTags((current) =>
                    current.includes(tag)
                      ? current.filter((entry) => entry !== tag)
                      : current.concat(tag),
                  )
                }
              >
                {tag}
              </ToggleButton>
            ))}
          </div>
          {error && (
            <AnswerStrip
              tone='warn'
              icon={<FaCircleExclamation />}
              title='Rating not saved'
              detail='Try again in a moment.'
            />
          )}
          <Button
            className={styles.saveRating}
            appearance='primary'
            disabled={saving || stars < 1}
            iconPosition='after'
            icon={
              <span className={styles.saveArrow}>
                <FaArrowRight />
              </span>
            }
            onClick={() => {
              save().catch(() => undefined)
            }}
          >
            {saving ? "Saving rating" : "Save rating"}
          </Button>
          <Caption1 style={{ fontSize: "17px" }}>
            Nothing is saved until you select Save rating.
          </Caption1>
        </div>
      </Card>
    </div>
  )
}
