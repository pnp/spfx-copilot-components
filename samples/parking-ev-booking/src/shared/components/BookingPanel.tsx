import * as React from 'react';
import { Button, Field, Input, Select, makeStyles, mergeClasses, shorthands, tokens } from '@fluentui/react-components';
import {
  Accessibility16Regular,
  ArrowSwap16Regular,
  Building16Regular,
  CalendarLtr16Regular,
  Clock16Regular,
  ErrorCircle16Filled,
  Flash16Regular,
  Info16Regular,
  Lightbulb16Regular,
  PlugConnected16Regular,
  Send16Regular,
  VehicleCar16Regular,
  VehicleMotorcycle16Regular,
  Warning16Filled
} from '@fluentui/react-icons';

import type { IAvailabilitySnapshot, IBayTile, IBookingAlternative, IBookingReceipt, IParkingBay, IValidationMessage } from '../models/parkingModels';
import { DEMO_NOTE } from '../rules/parkingRules';
import { slotTimes, vehicleRegError, windowHours, type IBookingFlowState } from '../rules/bookingFlow';
import { toMinutes } from '../rules/parkingRules';
import { formatShortDate } from '../utils/format';
import { drawCheck, REDUCED_MOTION, slideIn } from '../utils/motion';
import { STATE_LABEL, StateIcon, TYPE_LABEL, freeText, useStateStyles } from './bayVisuals';

const useStyles = makeStyles({
  panel: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
    borderRadius: tokens.borderRadiusXLarge,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2),
    borderTopWidth: tokens.strokeWidthThickest,
    borderTopColor: tokens.colorPaletteLightTealBorderActive,
    boxShadow: tokens.shadow8,
    animationName: slideIn,
    animationDuration: tokens.durationNormal,
    animationTimingFunction: tokens.curveDecelerateMid,
    animationFillMode: 'backwards',
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  persistent: { position: 'sticky', top: tokens.spacingVerticalM },
  header: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS },
  step: { fontSize: tokens.fontSizeBase100, letterSpacing: '0.08em', textTransform: 'uppercase', color: tokens.colorNeutralForeground3, fontWeight: tokens.fontWeightSemibold },
  heading: { margin: 0, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightSemibold, ':focus': { outlineStyle: 'none' } },
  sub: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200 },
  form: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS },
  full: { gridColumnStart: 1, gridColumnEnd: 3 },
  chosen: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalM, padding: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusLarge, backgroundColor: tokens.colorNeutralBackground2, ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2) },
  chosenCode: { fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeHero700, lineHeight: tokens.lineHeightHero700, fontWeight: tokens.fontWeightBold },
  chosenText: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXS, minWidth: 0 },
  pill: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, alignSelf: 'flex-start', padding: '2px 10px', borderRadius: tokens.borderRadiusCircular, fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold },
  hint: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS, padding: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusLarge, backgroundColor: tokens.colorBrandBackground2, color: tokens.colorBrandForeground2, fontSize: tokens.fontSizeBase200 },
  suggestions: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS, margin: 0, padding: 0, listStyleType: 'none' },
  suggestion: {
    display: 'inline-flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXS,
    fontFamily: tokens.fontFamilyMonospace,
    fontWeight: tokens.fontWeightSemibold,
    paddingTop: tokens.spacingVerticalXS,
    paddingBottom: tokens.spacingVerticalXS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke1),
    cursor: 'pointer',
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
    ':focus-visible': { outlineStyle: 'solid', outlineWidth: tokens.strokeWidthThick, outlineColor: tokens.colorStrokeFocus2, outlineOffset: '2px' }
  },
  suggestionOn: { backgroundColor: tokens.colorBrandBackground2, color: tokens.colorBrandForeground2, ...shorthands.borderColor(tokens.colorBrandStroke1) },
  facts: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, margin: 0 },
  fact: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
  factIcon: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: '28px', height: '28px', borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorBrandBackground2, color: tokens.colorBrandForeground2 },
  factText: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  term: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase100, textTransform: 'uppercase', letterSpacing: '0.06em' },
  def: { margin: 0, fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold },
  notice: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalS, padding: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusLarge, fontSize: tokens.fontSizeBase200, ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2) },
  noticeWarn: { backgroundColor: tokens.colorStatusWarningBackground1, color: tokens.colorStatusWarningForeground1 },
  noticeInfo: { backgroundColor: tokens.colorBrandBackground2, color: tokens.colorBrandForeground2 },
  noticeError: { backgroundColor: tokens.colorStatusDangerBackground1, color: tokens.colorStatusDangerForeground1 },
  noticeText: { margin: 0, color: tokens.colorNeutralForeground1 },
  alternatives: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS, margin: 0, padding: 0, listStyleType: 'none' },
  alternative: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: tokens.spacingHorizontalS, padding: tokens.spacingHorizontalS, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground2, ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke2) },
  altText: { display: 'flex', flexDirection: 'column', minWidth: 0, fontSize: tokens.fontSizeBase200 },
  altLabel: { fontWeight: tokens.fontWeightSemibold, fontSize: tokens.fontSizeBase300 },
  actions: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS },
  receiptMark: { display: 'inline-flex' },
  checkDisc: { fill: tokens.colorStatusSuccessForeground1 },
  checkPath: {
    fill: 'none',
    stroke: tokens.colorNeutralForegroundOnBrand,
    strokeWidth: 2.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    strokeDasharray: 32,
    animationName: drawCheck,
    animationDuration: tokens.durationSlow,
    animationDelay: tokens.durationFast,
    animationTimingFunction: tokens.curveEasyEase,
    animationFillMode: 'backwards',
    [REDUCED_MOTION]: { animationName: 'none' }
  },
  reference: { fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightBold, letterSpacing: '0.04em' },
  demo: { margin: 0, color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 }
});

export interface IBookingPanelProps {
  /** persistent is the sticky side column; inline is a plain card in the page flow. */
  variant: 'persistent' | 'inline';
  snapshot: IAvailabilitySnapshot;
  /** Selectable open days. */
  dates: string[];
  flow: IBookingFlowState;
  /** The chosen bay's tile in the current snapshot. */
  bay?: IBayTile;
  /** Compact picker for the inline view; the fullscreen plan is the picker there. */
  suggestions?: IBayTile[];
  /** Prefilled bay type from the prompt, shown so the user sees what was applied. */
  bayTypeHint?: string;
  reminderSent?: boolean;
  onDate: (date: string) => void;
  onStart: (time: string) => void;
  onEnd: (time: string) => void;
  onPickBay: (bayId: string) => void;
  onReg: (text: string) => void;
  onReview: () => void;
  onEdit: () => void;
  onClearBay: () => void;
  /** Leaves booking mode without writing anything. */
  onCancel: () => void;
  /** Shown when the user taps a bay that cannot be booked. */
  pickNotice?: string;
  onConfirm: () => void;
  onAlternative: (alternative: IBookingAlternative) => void;
  onRestart: () => void;
  onViewBookings?: () => void;
  onSuggestReminder?: () => void;
}

function typeGlyph(bay: IParkingBay): React.ReactElement {
  switch (bay.bayType) {
    case 'ev':
      return <Flash16Regular aria-hidden />;
    case 'accessible':
      return <Accessibility16Regular aria-hidden />;
    case 'motorcycle':
      return <VehicleMotorcycle16Regular aria-hidden />;
    default:
      return <VehicleCar16Regular aria-hidden />;
  }
}

function bayLine(bay: IParkingBay): string {
  return [TYPE_LABEL[bay.bayType], bay.chargerKw ? `${bay.chargerKw} kW` : '', bay.covered ? 'Covered' : '', `Zone ${bay.zone}`].filter((part: string) => !!part).join(' \u00b7 ');
}

function Notice(props: { tone: 'warn' | 'info' | 'error'; message: string; alert?: boolean }): React.ReactElement {
  const styles = useStyles();
  const tone: string = props.tone === 'error' ? styles.noticeError : props.tone === 'warn' ? styles.noticeWarn : styles.noticeInfo;
  return (
    <div className={mergeClasses(styles.notice, tone)} role={props.alert ? 'alert' : 'status'}>
      {props.tone === 'error' ? <ErrorCircle16Filled aria-hidden /> : props.tone === 'warn' ? <Warning16Filled aria-hidden /> : <Info16Regular aria-hidden />}
      <p className={styles.noticeText}>{props.message}</p>
    </div>
  );
}

function Fact(props: { term: string; value: string; icon: React.ReactElement }): React.ReactElement {
  const styles = useStyles();
  return (
    <div className={styles.fact}>
      <span className={styles.factIcon}>{props.icon}</span>
      <span className={styles.factText}>
        <dt className={styles.term}>{props.term}</dt>
        <dd className={styles.def}>{props.value}</dd>
      </span>
    </div>
  );
}

/** One panel for the whole write path: draft, review, conflict alternatives and receipt. Nothing is written until Confirm booking. */
export function BookingPanel(props: IBookingPanelProps): React.ReactElement {
  const styles = useStyles();
  const stateStyles = useStateStyles();
  const { snapshot, flow, bay } = props;
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const firstRender = React.useRef<boolean>(true);
  const times: string[] = slotTimes(snapshot.location);
  const startOptions: string[] = times.slice(0, -1);
  const endOptions: string[] = times.filter((time: string) => toMinutes(time) > toMinutes(snapshot.window.start));
  const messages: IValidationMessage[] = flow.validation?.errors ?? [];
  const conflict: boolean = messages.some((item: IValidationMessage) => item.code === 'conflict');
  const blocking: IValidationMessage[] = messages.filter((item: IValidationMessage) => item.code !== 'conflict');
  const warnings: IValidationMessage[] = flow.validation?.warnings ?? [];
  const regError: string | undefined = vehicleRegError(flow.vehicleReg);
  const hours: string = windowHours(snapshot.window);
  const open: boolean = snapshot.window.start !== snapshot.window.end;

  React.useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [flow.stage]);

  const selectRef = React.useRef<HTMLElement>(null);
  const pickedBay = React.useRef<string | undefined>(flow.bayId);
  React.useEffect(() => {
    if (pickedBay.current !== flow.bayId && flow.bayId && props.variant === 'inline') {
      selectRef.current?.scrollIntoView?.({ block: 'nearest' });
    }
    pickedBay.current = flow.bayId;
  }, [flow.bayId]);

  const heading = (text: string, step: string): React.ReactNode => (
    <div className={styles.header}>
      <span className={styles.step}>{step}</span>
      <h3 className={styles.heading} tabIndex={-1} ref={headingRef}>
        {text}
      </h3>
      <span className={styles.sub}>{`${snapshot.location.title} \u00b7 ${formatShortDate(snapshot.date)}`}</span>
    </div>
  );
  const variantClass: string = props.variant === 'persistent' ? styles.persistent : '';

  if (flow.stage === 'receipt' && flow.receipt) {
    const receipt: IBookingReceipt = flow.receipt;
    const code: string = bay?.bay.bayCode ?? receipt.booking.bayId;
    return (
      <aside key="receipt" className={mergeClasses(styles.panel, variantClass)} aria-label="Booking receipt">
        <div className={styles.header}>
          <span className={styles.receiptMark}>
            <svg width={28} height={28} viewBox="0 0 28 28" aria-hidden focusable="false">
              <circle className={styles.checkDisc} cx={14} cy={14} r={13} />
              <path className={styles.checkPath} d="M8 14.5l4 4 8-9" />
            </svg>
          </span>
          <h3 className={styles.heading} tabIndex={-1} ref={headingRef}>{`Bay ${code} is booked`}</h3>
          <span className={styles.reference} aria-label={`Reference ${receipt.reference}`}>
            {receipt.reference}
          </span>
        </div>
        <dl className={styles.facts}>
          <Fact term="Office" value={snapshot.location.title} icon={<Building16Regular aria-hidden />} />
          <Fact term="Date" value={formatShortDate(receipt.booking.date)} icon={<CalendarLtr16Regular aria-hidden />} />
          <Fact term="Time" value={`${receipt.booking.startTime}\u2013${receipt.booking.endTime}`} icon={<Clock16Regular aria-hidden />} />
          {bay && <Fact term="Bay" value={bayLine(bay.bay)} icon={typeGlyph(bay.bay)} />}
        </dl>
        <p className={styles.demo}>{receipt.note || DEMO_NOTE}</p>
        <div className={styles.actions}>
          {props.onViewBookings && (
            <Button appearance="primary" onClick={props.onViewBookings}>
              View my bookings
            </Button>
          )}
          {props.onSuggestReminder && (
            <Button appearance="secondary" icon={<Send16Regular />} disabled={props.reminderSent} onClick={props.onSuggestReminder}>
              {props.reminderSent ? 'Reminder suggestion sent' : 'Suggest a reminder'}
            </Button>
          )}
          <Button appearance="subtle" onClick={props.onRestart}>
            Book another
          </Button>
        </div>
      </aside>
    );
  }

  if (flow.stage === 'review') {
    const reviewBay: IParkingBay | undefined = bay?.bay;
    return (
      <aside key="review" className={mergeClasses(styles.panel, variantClass)} aria-label="Review booking">
        {heading('Review your booking', 'Step 2 of 2')}
        {!reviewBay ? (
          <p className={styles.sub} role="status">
            Checking the bay…
          </p>
        ) : (
          <dl className={styles.facts}>
            <Fact term="Office" value={snapshot.location.title} icon={<Building16Regular aria-hidden />} />
            <Fact term="Date" value={formatShortDate(snapshot.date)} icon={<CalendarLtr16Regular aria-hidden />} />
            <Fact term="Time" value={`${snapshot.window.start}\u2013${snapshot.window.end} (${hours})`} icon={<Clock16Regular aria-hidden />} />
            <Fact term="Bay" value={`${reviewBay.bayCode} \u00b7 ${bayLine(reviewBay)}`} icon={typeGlyph(reviewBay)} />
            {reviewBay.bayType === 'ev' && <Fact term="EV charging window" value={`${snapshot.window.start}\u2013${snapshot.window.end}${reviewBay.chargerKw ? ` at ${reviewBay.chargerKw} kW` : ''}`} icon={<PlugConnected16Regular aria-hidden />} />}
          </dl>
        )}
        <Field label="Vehicle registration (optional)" validationState={regError ? 'error' : 'none'} validationMessage={regError}>
          <Input value={flow.vehicleReg} placeholder="For example PW12 DEM" onChange={(_event, data) => props.onReg(data.value)} />
        </Field>
        {warnings.map((item: IValidationMessage) => (
          <Notice key={item.code} tone={item.code === 'evLong' || item.code === 'ownBooking' ? 'warn' : 'info'} message={item.message} />
        ))}
        {blocking.map((item: IValidationMessage) => (
          <Notice key={item.code} tone="error" alert message={item.message} />
        ))}
        {flow.error && !messages.length && <Notice tone="error" alert message={flow.error} />}
        {conflict && (
          <>
            <Notice tone="error" alert message={messages.find((item: IValidationMessage) => item.code === 'conflict')?.message ?? 'That bay is no longer free.'} />
            {(flow.validation?.alternatives.length ?? 0) > 0 ? (
              <div>
                <p className={styles.sub}>Nearest alternatives</p>
                <ul className={styles.alternatives} aria-label="Alternatives">
                  {flow.validation?.alternatives.map((alternative: IBookingAlternative) => (
                    <li key={`${alternative.kind}-${alternative.bayId}-${alternative.startTime}`} className={styles.alternative}>
                      <span className={styles.altText}>
                        <span className={styles.altLabel}>{alternative.label}</span>
                        <span>{`${formatShortDate(alternative.date)} \u00b7 ${alternative.startTime}\u2013${alternative.endTime}`}</span>
                      </span>
                      <Button size="small" appearance="primary" icon={<ArrowSwap16Regular />} aria-label={`Use ${alternative.label}`} onClick={() => props.onAlternative(alternative)}>
                        Use this
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className={styles.sub}>No alternatives are free right now. Edit the time or date.</p>
            )}
          </>
        )}
        <div className={styles.actions}>
          <Button appearance="primary" disabled={!flow.validation?.ok || flow.busy || !!regError || !reviewBay} onClick={props.onConfirm}>
            {flow.busy ? 'Booking…' : 'Confirm booking'}
          </Button>
          <Button appearance="secondary" disabled={flow.busy} onClick={props.onEdit}>
            Edit
          </Button>
          <Button appearance="subtle" disabled={flow.busy} onClick={props.onCancel}>
            Cancel
          </Button>
        </div>
        <p className={styles.demo}>{`${DEMO_NOTE} Nothing is booked until you confirm.`}</p>
      </aside>
    );
  }

  const chosen: IParkingBay | undefined = bay?.bay;
  return (
    <aside key="select" className={mergeClasses(styles.panel, variantClass)} aria-label="Book a bay" ref={selectRef}>
      {heading('Book a bay', 'Step 1 of 2 \u00b7 Choose a bay')}
      {props.bayTypeHint && <span className={styles.sub}>{`Looking for: ${props.bayTypeHint}`}</span>}
      <div className={styles.form}>
        <div className={styles.full}>
          <Field label="Date">
            <Select value={snapshot.date} onChange={(_event, data) => props.onDate(data.value)}>
              {props.dates.map((date: string) => (
                <option key={date} value={date}>
                  {formatShortDate(date)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Start">
          <Select value={snapshot.window.start} onChange={(_event, data) => props.onStart(data.value)}>
            {startOptions.map((time: string) => (
              <option key={time} value={time}>
                {time}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="End">
          <Select value={snapshot.window.end} onChange={(_event, data) => props.onEnd(data.value)}>
            {endOptions.map((time: string) => (
              <option key={time} value={time}>
                {time}
              </option>
            ))}
            {endOptions.length === 0 && <option value={snapshot.window.end}>{snapshot.window.end}</option>}
          </Select>
        </Field>
      </div>
      {!open && <Notice tone="error" alert message="Nothing is left to book on this date. Choose another day." />}
      {chosen ? (
        <div className={styles.chosen}>
          <span className={styles.chosenCode}>{chosen.bayCode}</span>
          <span className={styles.chosenText}>
            <span className={mergeClasses(styles.pill, stateStyles[bay?.state ?? 'free'])}>
              <StateIcon state={bay?.state ?? 'free'} />
              {STATE_LABEL[bay?.state ?? 'free']}
            </span>
            <span className={styles.sub}>{bayLine(chosen)}</span>
            <span className={styles.sub}>{bay && freeText(bay) ? `Free ${freeText(bay)}` : ''}</span>
          </span>
        </div>
      ) : props.suggestions ? (
        <div>
          <p className={styles.sub} id="parkwise-suggestions">{props.suggestions.length ? 'Free for your window. Pick one:' : 'No matching bay is fully free in this window. Try another time or date.'}</p>
          <ul className={styles.suggestions} aria-labelledby="parkwise-suggestions">
            {props.suggestions.map((tile: IBayTile) => (
              <li key={tile.bay.id}>
                <button type="button" className={styles.suggestion} aria-pressed={false} aria-label={`Choose bay ${tile.bay.bayCode}, ${bayLine(tile.bay)}`} onClick={() => props.onPickBay(tile.bay.id)}>
                  {typeGlyph(tile.bay)}
                  {tile.bay.bayCode}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className={styles.hint} role="status">
          <Lightbulb16Regular aria-hidden />
          Pick a free bay on the plan to continue.
        </div>
      )}
      {chosen && bay && bay.state === 'partly' && (
        <Notice tone="info" message="This bay is only free for part of your window. Review will suggest nearby alternatives." />
      )}
      {blocking.map((item: IValidationMessage) => (
        <Notice key={item.code} tone="error" alert message={item.message} />
      ))}
      {props.pickNotice && <Notice tone="warn" message={props.pickNotice} />}
      {chosen && props.suggestions && (
        <Button appearance="subtle" size="small" onClick={props.onClearBay} aria-label="Choose a different bay">
          Choose a different bay
        </Button>
      )}
      <div className={styles.actions}>
        <Button appearance="primary" disabled={!chosen || !open || blocking.length > 0 || flow.busy} onClick={props.onReview}>
          {flow.busy ? 'Checking…' : 'Review booking'}
        </Button>
        <Button appearance="subtle" onClick={props.onCancel}>
          Cancel
        </Button>
      </div>
      <span className={styles.sub}>{`Open ${snapshot.location.openingHours.open}\u2013${snapshot.location.openingHours.close}, half-hour slots.`}</span>
    </aside>
  );
}
