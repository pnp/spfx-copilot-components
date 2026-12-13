import * as React from "react"
import {
  Switch,
  Dropdown,
  Option,
  Button,
  Skeleton,
  makeStyles,
  tokens,
} from "@fluentui/react-components"
import { Fade, Stagger } from "@fluentui/react-motion-components-preview"

import type { IListCafeteriasFilter } from "../../models"
import { getDataService } from "../../services"
import { useDataQuery } from "../../hooks/useDataQuery"
import ErrorState from "../common/ErrorState"
import CardSkeleton from "../common/CardSkeleton"
import CafeteriaCard from "./CafeteriaCard"
import SectionHeader from "../tools/SectionHeader"

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalM,
  },
  filters: {
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalL,
    flexWrap: "wrap",
  },
  grid: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingHorizontalM,
  },
})

export interface ICafeteriaListViewProps {
  filter: IListCafeteriasFilter
  onFilterChange: (filter: IListCafeteriasFilter) => void
  onSelectCafeteria: (cafeteriaId: string) => void
}

export default function CafeteriaListView(props: ICafeteriaListViewProps): React.ReactElement {
  const styles = useStyles()
  const { filter, onFilterChange, onSelectCafeteria } = props

  const query = useDataQuery(
    () => getDataService().listCafeterias(filter),
    [filter.openNow, filter.building],
  )

  const allBuildings = useDataQuery(() => getDataService().listCafeterias(), [])
  const buildingOptions = React.useMemo(() => {
    const buildings = new Set((allBuildings.data ?? []).map((c) => c.building))
    return Array.from(buildings).sort()
  }, [allBuildings.data])

  return (
    <div className={styles.root}>
      <SectionHeader
        label={filter.openNow ? "Open right now" : "Cafeterias near you"}
        count={query.data?.length}
      />

      <div className={styles.filters}>
        <Switch
          label="Open now"
          checked={filter.openNow ?? false}
          onChange={(_, data) => onFilterChange({ ...filter, openNow: data.checked || undefined })}
        />
        <Dropdown
          aria-label="Building"
          placeholder="All buildings"
          value={filter.building ?? ""}
          selectedOptions={filter.building ? [filter.building] : []}
          onOptionSelect={(_, data) =>
            onFilterChange({ ...filter, building: data.optionValue || undefined })
          }
        >
          <Option value="">All buildings</Option>
          {buildingOptions.map((building) => (
            <Option key={building} value={building}>
              {building}
            </Option>
          ))}
        </Dropdown>
      </div>

      {query.loading && (
        <Skeleton className={styles.grid} aria-label="Loading cafeterias">
          {Array.from({ length: 6 }).map((_, index) => (
            <CardSkeleton key={index} footerItems={3} />
          ))}
        </Skeleton>
      )}
      {query.error && (
        <ErrorState message="We couldn't load cafeterias right now." />
      )}
      {!query.loading && !query.error && query.data && query.data.length === 0 && (
        <CafeteriaCardFallback filter={filter} onClear={() => onFilterChange({})} />
      )}
      {!query.loading && !query.error && query.data && query.data.length > 0 && (
        <div className={styles.grid}>
          <Stagger visible itemDelay={40}>
            {query.data.map((cafeteria) => (
              <Fade key={cafeteria.id} appear>
                <CafeteriaCard cafeteria={cafeteria} onSelect={onSelectCafeteria} />
              </Fade>
            ))}
          </Stagger>
        </div>
      )}
    </div>
  )
}

function CafeteriaCardFallback(props: {
  filter: IListCafeteriasFilter
  onClear: () => void
}): React.ReactElement {
  return (
    <div role="status">
      No cafeterias match these filters.{" "}
      {(props.filter.openNow || props.filter.building) && <Button appearance="subtle" onClick={props.onClear}>Clear filters</Button>}
    </div>
  )
}
