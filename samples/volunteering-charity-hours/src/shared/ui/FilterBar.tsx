import * as React from 'react';
import { Button, Field, Input, Select, Switch, ToggleButton, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { FilterRegular } from '@fluentui/react-icons';

import { SearchRequest } from '../../domain/query';
import { AREAS, AreaName, CAUSES, Cause, FOCUS_FILTERS, FocusFilter } from '../../domain/types';
import { DateOnly, addDays, firstOfNextMonth, lastOfNextMonth } from '../../domain/dates';
import { CAUSE_LABELS, FOCUS_LABELS } from '../format';

export type WhenPreset = 'default' | 'thisMonth' | 'nextMonth' | 'custom';

export const whenRange = (preset: WhenPreset, today: DateOnly): { dateFrom?: string; dateTo?: string } => {
  if (preset === 'thisMonth') return { dateFrom: today, dateTo: addDays(firstOfNextMonth(today), -1) };
  if (preset === 'nextMonth') return { dateFrom: firstOfNextMonth(today), dateTo: lastOfNextMonth(today) };
  return {};
};

export const presetOf = (request: SearchRequest, today: DateOnly): WhenPreset => {
  if (!request.dateFrom && !request.dateTo) return 'default';
  const t = whenRange('thisMonth', today);
  const n = whenRange('nextMonth', today);
  if (request.dateFrom === t.dateFrom && request.dateTo === t.dateTo) return 'thisMonth';
  if (request.dateFrom === n.dateFrom && request.dateTo === n.dateTo) return 'nextMonth';
  return 'custom';
};

export interface IFilterBarProps {
  request: SearchRequest;
  today: DateOnly;
  /** Every change is routed through the argument normaliser by the parent, so out-of-range dates get a visible notice. */
  onChange: (patch: Partial<SearchRequest>) => void;
  onClear: () => void;
  /** Inline collapses the secondary filters behind a button; fullscreen shows everything. */
  collapsible?: boolean;
  vertical?: boolean;
  idPrefix: string;
}

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: 0 },
  chips: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalXS },
  chipsVertical: { flexDirection: 'column', alignItems: 'stretch' },
  groupLabel: { fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground2 },
  more: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: tokens.spacingHorizontalM,
    alignItems: 'end',
    padding: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground2,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`
  },
  moreVertical: { gridTemplateColumns: 'minmax(0, 1fr)', padding: 0, backgroundColor: 'transparent', borderTopStyle: 'none', borderRightStyle: 'none', borderBottomStyle: 'none', borderLeftStyle: 'none' },
  toggles: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXXS },
  moreRow: {
    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
    padding: 0,
    backgroundColor: 'transparent',
    borderTopStyle: 'none',
    borderRightStyle: 'none',
    borderBottomStyle: 'none',
    borderLeftStyle: 'none'
  },
  clearCell: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: tokens.spacingVerticalXXS },
  activeCount: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  row: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, alignItems: 'center' }
});

export default function FilterBar(props: IFilterBarProps): React.ReactElement {
  const s = useStyles();
  const { request, today } = props;
  const [open, setOpen] = React.useState(!props.collapsible);
  const preset = presetOf(request, today);
  const focus: FocusFilter = request.focus || 'recommended';
  const moreId = props.idPrefix + '-more';
  const active =
    (request.area ? 1 : 0) + (request.cause ? 1 : 0) + (request.virtualOnly ? 1 : 0) + (request.teamFriendly ? 1 : 0) + (preset !== 'default' ? 1 : 0);

  const compactRow = !props.collapsible;

  const focusSelect = (
    <Field label="Show">
      <Select value={focus} onChange={(_e, d) => props.onChange({ focus: d.value as FocusFilter })} data-testid="filter-focus">
        {FOCUS_FILTERS.map((f) => (
          <option key={f} value={f}>{FOCUS_LABELS[f]}</option>
        ))}
      </Select>
    </Field>
  );

  return (
    <div className={s.root} data-testid="filter-bar">
      {!compactRow ? (
        <div role="group" aria-label="Focus" className={mergeClasses(s.chips, props.vertical && s.chipsVertical)}>
          {FOCUS_FILTERS.map((f) => (
            <ToggleButton
              key={f}
              size="small"
              shape="circular"
              checked={focus === f}
              onClick={() => props.onChange({ focus: f })}
              data-testid={'focus-' + f}
            >
              {FOCUS_LABELS[f]}
            </ToggleButton>
          ))}
        </div>
      ) : undefined}
      {!compactRow ? (
        <div className={s.row}>
          {props.collapsible ? (
            <Button size="small" appearance="secondary" icon={<FilterRegular />} aria-expanded={open} aria-controls={moreId} onClick={() => setOpen(!open)} data-testid="toggle-filters">
              {open ? 'Hide filters' : 'More filters' + (active > 0 ? ' (' + active + ' on)' : '')}
            </Button>
          ) : undefined}
          {active > 0 ? (
            <Button size="small" appearance="subtle" onClick={props.onClear} data-testid="clear-filters">
              Clear filters
            </Button>
          ) : undefined}
        </div>
      ) : undefined}
      {open ? (
        <div id={moreId} className={mergeClasses(s.more, props.vertical && s.moreVertical, compactRow && s.moreRow)}>
          {compactRow ? focusSelect : undefined}
          <Field label="Cause">
            <Select
              value={request.cause || ''}
              onChange={(_e, d) => props.onChange({ cause: d.value === '' ? undefined : (d.value as Cause) })}
              data-testid="filter-cause"
            >
              <option value="">Any cause</option>
              {CAUSES.map((c) => (
                <option key={c} value={c}>{CAUSE_LABELS[c]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Area">
            <Select
              value={request.area || ''}
              onChange={(_e, d) => props.onChange({ area: d.value === '' ? undefined : (d.value as AreaName), locationLabel: undefined })}
              data-testid="filter-area"
            >
              <option value="">All areas</option>
              {AREAS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </Select>
          </Field>
          <Field label="When">
            <Select
              value={preset}
              onChange={(_e, d) => {
                const next = d.value as WhenPreset;
                if (next === 'custom') props.onChange({ dateFrom: request.dateFrom || today, dateTo: request.dateTo || addDays(today, 56) });
                else props.onChange(whenRange(next, today));
              }}
              data-testid="filter-when"
            >
              <option value="default">Next 8 weeks</option>
              <option value="thisMonth">Rest of this month</option>
              <option value="nextMonth">Next month</option>
              <option value="custom">Custom dates</option>
            </Select>
          </Field>
          {preset === 'custom' ? (
            <>
              <Field label="From">
                <Input type="date" value={request.dateFrom || ''} onChange={(_e, d) => props.onChange({ dateFrom: d.value || undefined })} data-testid="filter-from" />
              </Field>
              <Field label="To">
                <Input type="date" value={request.dateTo || ''} onChange={(_e, d) => props.onChange({ dateTo: d.value || undefined })} data-testid="filter-to" />
              </Field>
            </>
          ) : undefined}
          <div className={s.toggles}>
            <Switch label="Online only" checked={request.virtualOnly === true} onChange={(_e, d) => props.onChange({ virtualOnly: d.checked })} data-testid="filter-virtual" />
            <Switch label="Team-friendly" checked={request.teamFriendly === true} onChange={(_e, d) => props.onChange({ teamFriendly: d.checked })} data-testid="filter-team" />
          </div>
          {compactRow ? (
            <div className={s.clearCell}>
              {active > 0 ? <span className={s.activeCount} data-testid="filters-active">{active} {active === 1 ? 'filter' : 'filters'} on</span> : undefined}
              {active > 0 ? (
                <Button size="small" appearance="subtle" onClick={props.onClear} data-testid="clear-filters">
                  Clear filters
                </Button>
              ) : undefined}
            </div>
          ) : undefined}
        </div>
      ) : undefined}
    </div>
  );
}
