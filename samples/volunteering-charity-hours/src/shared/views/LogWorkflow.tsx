import * as React from 'react';
import { Button, Field, Input, Radio, RadioGroup, Select, Spinner, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowLeftRegular, CheckmarkCircleRegular } from '@fluentui/react-icons';

import { HoursReceipt } from '../../domain/IGiveTimeService';
import { NormalisedLog } from '../../domain/normalise';
import { buildHoursDraftSummary, buildReceiptSummary } from '../../domain/modelContext';
import { HoursDraft, HoursValidation, LogView, MyVolunteeringModel, TimeType } from '../../domain/types';
import { formatShortDate } from '../../domain/dates';
import { MIDDOT, TIME_TYPE_LABELS } from '../format';
import { GLASS_SURFACE, SURFACE_RADIUS, usePrimaryStyles } from '../theme';
import { useRuntime, usePublish, useServiceData } from '../runtime';
import Notice from '../ui/Notice';
import { LogStatusBadge } from '../ui/StatusBadge';
import { fmtHours } from '../ui/Visuals';
import { LoadState } from './DiscoverViews';

type Stage = 'edit' | 'review' | 'submitting' | 'failed' | 'receipt';

export interface LogPrefill {
  nonce: number;
  draft: HoursDraft;
  label: string;
}

const useStyles = makeStyles({
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalL,
    borderRadius: SURFACE_RADIUS,
    ...GLASS_SURFACE,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`,
    boxShadow: tokens.shadow2,
    minWidth: 0
  },
  title: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1, outlineStyle: 'none' },
  form: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: tokens.spacingVerticalS, minWidth: 0 },
  wide: { minWidth: 0, maxWidth: '100%', width: '100%' },
  facts: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS, margin: 0, fontSize: tokens.fontSizeBase300 },
  dt: { color: tokens.colorNeutralForeground2 },
  dd: { margin: 0, color: tokens.colorNeutralForeground1, overflowWrap: 'anywhere' },
  list: { margin: 0, paddingLeft: tokens.spacingHorizontalXL, color: tokens.colorNeutralForeground1, fontSize: tokens.fontSizeBase300 },
  row: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, alignItems: 'center', justifyContent: 'space-between', padding: `${tokens.spacingVerticalXS} 0` },
  actions: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS, alignItems: 'center' },
  muted: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 },
  hint: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200 },
  plain: { listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS },
  receipt: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    padding: tokens.spacingVerticalM,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground3,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`
  },
  receiptId: { fontFamily: tokens.fontFamilyMonospace, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1 }
});

const UNEXPECTED = 'The demo service failed unexpectedly. Nothing was submitted and your draft is kept. Try again.';
const CHARITY_PREFIX = 'charity:';

const isEmptyDraft = (d: HoursDraft): boolean =>
  !d.activityId && !d.charityId && !d.date && d.hours === undefined && !d.timeType && !d.correctsLogId;

/** What submitting would do to the volunteering-leave allowance. Pending hours are reserved, never used. */
export const allowanceEffect = (draft: HoursDraft, v: HoursValidation | undefined): string => {
  if (draft.timeType === 'personalTime') return 'None. Personal time does not use your volunteering allowance.';
  if (draft.timeType !== 'volunteeringLeave') return 'Choose volunteering leave or personal time to see the effect.';
  const hours = typeof draft.hours === 'number' && isFinite(draft.hours) ? draft.hours : undefined;
  if (hours === undefined || !v) return 'Reserves these hours from your allowance while pending. They are used only once verified.';
  const after = v.allowance.availableAfterPending - hours;
  return (
    'Reserves ' + fmtHours(hours) + ' while pending (available after pending: ' + fmtHours(v.allowance.availableAfterPending) + ' \u2192 ' + fmtHours(after) +
    '). Reserved is not used; it counts as used only once verified.'
  );
};

/**
 * The complete log-hours workflow: edit, visible validation, review, explicit confirm and a pending-verification
 * receipt. Prompt values only prefill the draft. Failures keep the draft and stay retryable.
 */
export function LogDraftPanel(props: {
  initial: NormalisedLog;
  model?: MyVolunteeringModel;
  active?: boolean;
  prefill?: LogPrefill;
  /** Lists needs-information logs with a correct-and-resubmit action (inline; the fullscreen table has its own). */
  showCorrections?: boolean;
}): React.ReactElement {
  const s = useStyles();
  const primaryStyles = usePrimaryStyles();
  const runtime = useRuntime();
  const [draft, setDraft] = React.useState<HoursDraft>(props.initial.draft);
  const [stage, setStage] = React.useState<Stage>('edit');
  const [hoursText, setHoursText] = React.useState<string>(props.initial.draft.hours === undefined ? '' : String(props.initial.draft.hours));
  const [failure, setFailure] = React.useState<{ message: string; retryable: boolean } | undefined>(undefined);
  const [result, setResult] = React.useState<HoursReceipt | undefined>(undefined);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const keyRef = React.useRef<string | undefined>(undefined);
  const inFlight = React.useRef(false);
  const mounted = React.useRef(true);
  const lastNonce = React.useRef(0);
  const validation = useServiceData<HoursValidation>(() => runtime.service.validateHours(draft), [draft]);
  const v = validation.data;
  const m = props.model;

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const prefill = props.prefill;
  React.useEffect(() => {
    if (!prefill || prefill.nonce === lastNonce.current) return;
    lastNonce.current = prefill.nonce;
    setDraft(prefill.draft);
    setHoursText(prefill.draft.hours === undefined ? '' : String(prefill.draft.hours));
    setStage('edit');
    setResult(undefined);
    setFailure(undefined);
    keyRef.current = undefined;
    runtime.announce(prefill.label + ' Nothing was submitted.', 'info');
  }, [prefill && prefill.nonce]);

  React.useEffect(() => {
    if (stage !== 'edit' && stage !== 'submitting' && headingRef.current) headingRef.current.focus();
  }, [stage]);

  const subjectTitle = v && (v.activityTitle || v.charityName) ? (v.activityTitle || v.charityName) : undefined;
  const status = stage === 'review' || stage === 'submitting' ? 'reviewing' : stage === 'failed' ? 'error' : stage === 'receipt' ? 'submitted' : 'draft';
  const summary = React.useMemo(() => {
    if (stage === 'receipt' && result) return buildReceiptSummary(result.receipt);
    if (!v) return undefined;
    return buildHoursDraftSummary({ draft, status, subjectTitle, validation: v, availableAfterPending: v.allowance.availableAfterPending });
  }, [draft, v, stage, result]);
  usePublish(summary, props.active !== false);

  const update = (patch: Partial<HoursDraft>): void => {
    setDraft((d) => ({ ...d, ...patch }));
    keyRef.current = undefined;
  };

  const chooseSubject = (value: string): void => {
    if (value === '') update({ activityId: undefined, charityId: undefined });
    else if (value.indexOf(CHARITY_PREFIX) === 0) update({ activityId: undefined, charityId: value.slice(CHARITY_PREFIX.length) });
    else {
      const choice = m ? m.logChoices.filter((c) => c.activityId === value)[0] : undefined;
      update({ activityId: value, charityId: undefined, date: draft.date || (choice ? choice.date : undefined) });
    }
  };

  const clearDraft = (): void => {
    setDraft({});
    setHoursText('');
    setStage('edit');
    setResult(undefined);
    setFailure(undefined);
    keyRef.current = undefined;
    runtime.announce('Draft cleared. Nothing was submitted.', 'info');
  };

  const startReview = (): void => {
    if (!v || !v.ok) return;
    keyRef.current = keyRef.current || runtime.newKey('hours', draft.correctsLogId || draft.activityId || draft.charityId || 'independent');
    setStage('review');
    runtime.announce('Review your hours. Nothing is submitted until you confirm.', 'info');
  };

  const backToEdit = (): void => {
    setStage('edit');
    setFailure(undefined);
    runtime.announce('Back to editing. Nothing was submitted and your draft is kept.', 'info');
  };

  const release = (): void => {
    inFlight.current = false;
  };

  const confirm = async (): Promise<void> => {
    if (inFlight.current || (stage !== 'review' && stage !== 'failed')) return;
    inFlight.current = true;
    setStage('submitting');
    try {
      const key = keyRef.current || runtime.newKey('hours', 'retry');
      keyRef.current = key;
      const r = await runtime.service.submitHours({ draft, idempotencyKey: key });
      if (!mounted.current) return;
      if (r.ok) {
        setResult(r.data);
        setStage('receipt');
        runtime.announce('Hours submitted for verification. Receipt ' + r.data.receipt.id + '.', 'success');
        runtime.bump();
      } else {
        setFailure({ message: r.message, retryable: r.retryable });
        setStage('failed');
        runtime.announce(r.message + ' Nothing was submitted.', 'error');
        if (r.code === 'hoursInvalid') runtime.bump();
      }
    } catch {
      if (!mounted.current) return;
      setFailure({ message: UNEXPECTED, retryable: true });
      setStage('failed');
      runtime.announce(UNEXPECTED, 'error');
    } finally {
      release();
    }
  };

  const logMore = (): void => {
    setDraft({});
    setHoursText('');
    setResult(undefined);
    setFailure(undefined);
    keyRef.current = undefined;
    setStage('edit');
    runtime.announce('Ready for another entry. Your submitted hours are pending verification.', 'info');
  };

  const resubmitFrom = (l: LogView): void => {
    setDraft({ activityId: l.activityId, charityId: l.activityId ? undefined : l.charityId, date: l.date, hours: l.hours, timeType: l.timeType, correctsLogId: l.id });
    setHoursText(String(l.hours));
    setStage('edit');
    keyRef.current = undefined;
    runtime.announce('Correcting ' + l.title + ' on ' + formatShortDate(l.date) + '. Nothing was submitted.', 'info');
  };

  const heading = (text: string): React.ReactElement => (
    <h3 className={s.title} tabIndex={-1} ref={headingRef}>
      {text}
    </h3>
  );

  if (stage === 'submitting') {
    return (
      <section className={s.card} aria-label="Log hours" data-testid="log-draft" data-stage="submitting" tabIndex={-1}>
        <Spinner size="small" label={'Submitting\u2026 please wait'} labelPosition="after" />
      </section>
    );
  }

  if (stage === 'receipt' && result) {
    const log = result.log;
    return (
      <section className={s.card} aria-label="Log hours" data-testid="log-draft" data-stage="receipt" tabIndex={-1}>
        {heading('Hours submitted for verification')}
        <div className={s.receipt} data-testid="receipt">
          <span className={s.receiptId}>Receipt {result.receipt.id}</span>
          <span>{result.receipt.subjectTitle} {MIDDOT} {formatShortDate(log.date)} {MIDDOT} {fmtHours(log.hours)}</span>
          <span><LogStatusBadge status={log.status} /></span>
          <span className={s.muted}>{result.receipt.note}</span>
          <span className={s.hint}>{result.receipt.at}{result.replayed ? ' ' + MIDDOT + ' already recorded, nothing changed again' : ''}</span>
          <span className={s.muted} data-testid="receipt-next">Next: a coordinator reviews it. Until then it counts as pending, not verified, and any volunteering leave stays reserved rather than used.</span>
        </div>
        <div className={s.actions}>
          <Button appearance="primary" className={primaryStyles.primary} icon={<CheckmarkCircleRegular />} onClick={logMore} data-testid="log-more">Log more hours</Button>
        </div>
      </section>
    );
  }

  if ((stage === 'review' || stage === 'failed') && v) {
    return (
      <section className={s.card} aria-label="Log hours" data-testid="log-draft" data-stage={stage} tabIndex={-1}>
        {heading(stage === 'failed' ? 'That didn\u2019t go through' : 'Review your hours')}
        {stage === 'failed' && failure ? <Notice tone="error" role="alert" title="Nothing was submitted" testId="log-failure">{failure.message}</Notice> : undefined}
        <dl className={s.facts} data-testid="log-review">
          <dt className={s.dt}>Activity</dt>
          <dd className={s.dd}>{subjectTitle || 'Not chosen'}{draft.activityId ? '' : ' (independent)'}</dd>
          <dt className={s.dt}>Charity</dt>
          <dd className={s.dd}>{v.charityName || 'Not chosen'}</dd>
          <dt className={s.dt}>Date</dt>
          <dd className={s.dd}>{draft.date ? formatShortDate(draft.date) : 'Not chosen'}</dd>
          <dt className={s.dt}>Hours</dt>
          <dd className={s.dd}>{draft.hours !== undefined ? fmtHours(draft.hours) : 'Not chosen'}</dd>
          <dt className={s.dt}>Time used</dt>
          <dd className={s.dd}>{draft.timeType ? TIME_TYPE_LABELS[draft.timeType] : 'Not chosen'}</dd>
          <dt className={s.dt}>Allowance effect</dt>
          <dd className={s.dd}>{allowanceEffect(draft, v)}</dd>
          {draft.correctsLogId ? (
            <>
              <dt className={s.dt}>Correction</dt>
              <dd className={s.dd}>Replaces {draft.correctsLogId}, which needed more information.</dd>
            </>
          ) : undefined}
          <dt className={s.dt}>Demo data</dt>
          <dd className={s.dd}>Fictional charity and activity. Nothing here is a real submission.</dd>
        </dl>
        {v.notes.map((n) => (
          <Notice key={n.code} tone="info">{n.message}</Notice>
        ))}
        <div className={s.actions}>
          {stage === 'review' || (failure && failure.retryable) ? (
            <Button appearance="primary" className={primaryStyles.primary} onClick={() => { confirm().catch(() => undefined); }} data-testid="confirm-hours">
              {stage === 'failed' ? 'Try again' : 'Confirm and submit hours'}
            </Button>
          ) : undefined}
          <Button appearance="secondary" icon={<ArrowLeftRegular />} onClick={backToEdit} data-testid="back-to-edit">
            Back to edit
          </Button>
        </div>
        <span className={s.hint}>Nothing is submitted until you confirm. A coordinator verifies it afterwards.</span>
      </section>
    );
  }

  const known = m ? m.logChoices.some((c) => c.activityId === draft.activityId) : false;
  const subjectValue = draft.activityId ? draft.activityId : draft.charityId ? CHARITY_PREFIX + draft.charityId : '';
  const issues = v ? v.issues : [];
  const unlogged = m ? m.unloggedSuggestions : [];
  const fixable = m ? m.logs.filter((l) => l.canResubmit) : [];
  const reason = !v ? 'Checking your draft\u2026' : v.ok ? undefined : isEmptyDraft(draft) ? 'Choose an activity, date, hours and time used to enable review.' : issues.length === 1 ? 'Fix this first: ' + issues[0].message : 'Fix the ' + issues.length + ' items above first, starting with: ' + issues[0].message;
  const empty = isEmptyDraft(draft);
  const maxDate = runtime.today;
  return (
    <section className={s.card} aria-label="Log hours" data-testid="log-draft" data-stage="edit" tabIndex={-1}>
      {heading('Log volunteering hours')}
      {props.initial.notices.map((n) => (
        <Notice key={n.field + n.message} tone="warning" testId="arg-notice">{n.message}</Notice>
      ))}
      <span className={s.hint} data-testid="log-prefill-note">Values from your request only fill this form. Nothing is submitted until you review and confirm.</span>
      {draft.correctsLogId ? (
        <Notice tone="info" title={'Correcting ' + draft.correctsLogId} testId="correcting-note">
          The original is replaced when you submit the corrected entry. Change what needs fixing below.
        </Notice>
      ) : undefined}
      <LoadState handle={validation} what="the draft check" />
      <div className={s.form}>
        <Field className={s.wide} label="Activity or charity" hint="Pick a past activity, or an independent charity.">
          <Select className={s.wide} value={subjectValue} onChange={(_e, d) => chooseSubject(d.value)} data-testid="log-subject">
            <option value="">{'Choose\u2026'}</option>
            {draft.activityId && !known ? <option value={draft.activityId}>{(v && v.activityTitle) || draft.activityId}</option> : undefined}
            <optgroup label="Past activities">
              {(m ? m.logChoices : []).map((c) => (
                <option key={c.activityId} value={c.activityId} disabled={!c.loggable}>
                  {c.title + ': ' + formatShortDate(c.date) + (c.loggable ? '' : ' (' + (c.reason && c.reason.indexOf('organiser') >= 0 ? 'cancelled by the organiser' : 'you cancelled') + ')')}
                </option>
              ))}
            </optgroup>
            <optgroup label="Independent volunteering">
              {(m ? m.charityChoices : []).map((c) => (
                <option key={c.id} value={CHARITY_PREFIX + c.id}>{c.name}</option>
              ))}
            </optgroup>
          </Select>
        </Field>
        <Field label="Date" hint="Today or earlier; this year or last year.">
          <Input
            type="date"
            max={maxDate}
            value={draft.date || ''}
            onChange={(_e, d) => update({ date: d.value === '' ? undefined : d.value })}
            data-testid="log-date"
          />
        </Field>
        <Field label="Hours" hint="0.5 to 16, in half-hour steps. It can differ from the scheduled duration.">
          <Input
            type="number"
            min={0.5}
            max={16}
            step={0.5}
            value={hoursText}
            onChange={(_e, d) => {
              setHoursText(d.value);
              update({ hours: d.value.trim() === '' ? undefined : Number(d.value) });
            }}
            data-testid="log-hours"
          />
        </Field>
        <Field label="Time used" hint="Volunteering leave draws on your allowance; personal time does not.">
          <RadioGroup
            value={draft.timeType || ''}
            onChange={(_e, d) => update({ timeType: d.value as TimeType })}
            layout="horizontal"
            data-testid="log-timetype"
          >
            <Radio value="volunteeringLeave" label={TIME_TYPE_LABELS.volunteeringLeave} data-testid="time-leave" />
            <Radio value="personalTime" label={TIME_TYPE_LABELS.personalTime} data-testid="time-personal" />
          </RadioGroup>
        </Field>
      </div>
      <span className={s.muted} data-testid="allowance-effect">Allowance effect: {allowanceEffect(draft, v)}</span>
      {empty ? (
        <span className={s.muted} data-testid="draft-empty">Choose an activity to start. {v ? 'You have ' + fmtHours(v.allowance.availableAfterPending) + ' of allowance left after pending.' : ''}</span>
      ) : issues.length > 0 ? (
        <Notice tone="warning" title={'Needs attention (' + issues.length + ')'} testId="draft-issues">
          <ul className={s.list}>
            {issues.map((i) => (
              <li key={i.code}>{i.message}</li>
            ))}
          </ul>
        </Notice>
      ) : v ? (
        <Notice tone="success" testId="draft-ok">This draft passes the checks. Review it next.</Notice>
      ) : undefined}
      {v ? v.notes.map((n) => <Notice key={n.code} tone="info">{n.message}</Notice>) : undefined}
      {unlogged.length > 0 ? (
        <div>
          <h4 className={s.title}>Activities without logged hours</h4>
          <ul className={s.plain}>
            {unlogged.map((u) => (
              <li key={u.activityId} className={s.row} data-testid="unlogged-row">
                <span>{u.title} {MIDDOT} {formatShortDate(u.date)}</span>
                <Button
                  size="small"
                  appearance="secondary"
                  onClick={() => {
                    setDraft({ ...draft, activityId: u.activityId, charityId: undefined, date: u.date });
                    keyRef.current = undefined;
                    runtime.announce('Draft now uses ' + u.title + ' on ' + formatShortDate(u.date) + '. Nothing was submitted.', 'info');
                  }}
                  aria-label={'Use in draft: ' + u.title}
                >
                  Use in draft
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : undefined}
      {props.showCorrections !== false && fixable.length > 0 ? (
        <div>
          <h4 className={s.title}>Needs more information</h4>
          <ul className={s.plain}>
            {fixable.map((l) => (
              <li key={l.id} className={s.row} data-testid="fixable-row">
                <span>
                  {l.title} {MIDDOT} {formatShortDate(l.date)} {MIDDOT} {fmtHours(l.hours)}
                  {l.verifierNote ? <span className={s.hint}> {MIDDOT} {l.verifierNote}</span> : undefined}
                </span>
                <Button size="small" appearance="secondary" data-testid="resubmit-draft" aria-label={'Correct and resubmit ' + l.title + ' on ' + formatShortDate(l.date)} onClick={() => resubmitFrom(l)}>
                  Correct and resubmit
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : undefined}
      <div className={s.actions}>
        <Button appearance="primary" className={primaryStyles.primary} disabled={!v || !v.ok} onClick={startReview} aria-describedby="review-disabled-reason" data-testid="review-hours">Review hours</Button>
        {!empty ? <Button appearance="secondary" onClick={clearDraft} data-testid="clear-draft">Clear draft</Button> : undefined}
      </div>
      {reason ? <div id="review-disabled-reason" className={s.hint} data-testid="review-disabled-reason">{reason}</div> : undefined}
    </section>
  );
}

/** Lets the fullscreen logs table hand a log to the draft panel. */
export const prefillFromLog = (l: LogView, nonce: number): LogPrefill => ({
  nonce,
  label: 'Correcting ' + l.title + ' on ' + formatShortDate(l.date) + '.',
  draft: { activityId: l.activityId, charityId: l.activityId ? undefined : l.charityId, date: l.date, hours: l.hours, timeType: l.timeType, correctsLogId: l.id }
});
