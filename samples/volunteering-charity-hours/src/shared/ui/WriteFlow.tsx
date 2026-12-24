import * as React from 'react';
import { Button, Checkbox, Spinner, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { ArrowLeftRegular, CheckmarkCircleRegular, DismissRegular } from '@fluentui/react-icons';

import { CancelCheck, OpportunityView, Receipt, SignUpCheck } from '../../domain/types';
import { ServiceFailure, ServiceResult } from '../../domain/IGiveTimeService';
import { formatShortDate } from '../../domain/dates';
import { detailRows } from '../details';
import { MIDDOT, displayText, timeRange } from '../format';
import { usePrimaryStyles } from '../theme';
import { useRuntime } from '../runtime';
import Notice from './Notice';

export type FlowKind = 'signUp' | 'joinWaitlist' | 'leaveWaitlist' | 'cancel';

export type FlowReport =
  | { phase: 'review'; activityId: string; title: string }
  | { phase: 'done'; receipt: Receipt }
  | { phase: 'failed'; activityId: string; message: string }
  | { phase: 'back'; activityId: string };

export interface IWriteFlowProps {
  kind: FlowKind;
  activityId: string;
  title: string;
  /** Called when the person leaves the flow (Back or Done). The parent restores focus. */
  onClose: (report: FlowReport) => void;
  /** Called on every phase change so the parent can publish model context. */
  onReport?: (report: FlowReport) => void;
  inDialog?: boolean;
}

type Effective = 'signUp' | 'joinWaitlist';

type Step =
  | { name: 'loading' }
  | { name: 'review'; signUp?: SignUpCheck; cancel?: CancelCheck; leave?: OpportunityView; opp?: OpportunityView; effective?: Effective; changed?: string }
  | { name: 'blocked'; messages: string[]; codes?: string[]; opp?: OpportunityView }
  | { name: 'loadError'; message: string; retryable: boolean }
  | { name: 'submitting' }
  | { name: 'failed'; failure: ServiceFailure }
  | { name: 'receipt'; receipt: Receipt; replayed: boolean };

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
  heading: {
    margin: 0,
    fontSize: tokens.fontSizeBase500,
    lineHeight: tokens.lineHeightBase500,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
    outlineStyle: 'none',
    overflowWrap: 'anywhere'
  },
  headerRow: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: tokens.spacingHorizontalM, position: 'sticky', top: 0, zIndex: 1, backgroundColor: tokens.colorNeutralBackground1 },
  facts: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalXXS, margin: 0, fontSize: tokens.fontSizeBase300 },
  dt: { color: tokens.colorNeutralForeground2 },
  dd: { margin: 0, color: tokens.colorNeutralForeground1, overflowWrap: 'anywhere' },
  list: { margin: 0, paddingLeft: tokens.spacingHorizontalXL, color: tokens.colorNeutralForeground1, fontSize: tokens.fontSizeBase300 },
  actions: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalS },
  dialogActions: { position: 'sticky', bottom: 0, paddingTop: tokens.spacingVerticalS, paddingBottom: tokens.spacingVerticalS, backgroundColor: tokens.colorNeutralBackground1 },
  receipt: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    padding: tokens.spacingVerticalM,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground3,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`
  },
  receiptId: { fontFamily: tokens.fontFamilyMonospace, fontWeight: tokens.fontWeightSemibold, color: tokens.colorNeutralForeground1 },
  muted: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase300 },
  hint: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200 }
});

const TITLES: Record<FlowKind, string> = {
  signUp: 'Review your sign-up',
  joinWaitlist: 'Review joining the waitlist',
  leaveWaitlist: 'Review leaving the waitlist',
  cancel: 'Review cancelling your sign-up'
};

const CONFIRM_LABELS: Record<FlowKind, string> = {
  signUp: 'Confirm sign-up',
  joinWaitlist: 'Join waitlist',
  leaveWaitlist: 'Leave waitlist',
  cancel: 'Cancel my sign-up'
};

const RECEIPT_TITLES: Record<Receipt['action'], string> = {
  signUp: 'Sign-up confirmed',
  joinWaitlist: 'Added to the waitlist',
  leaveWaitlist: 'Removed from the waitlist',
  cancel: 'Sign-up cancelled',
  submitHours: 'Hours submitted for verification',
  acknowledge: 'Change acknowledged'
};

const RECEIPT_NEXT: Record<Receipt['action'], string> = {
  signUp: 'Next: it now appears under My volunteering. You can cancel from there.',
  joinWaitlist: 'Next: this is not a booking. You will be offered a place if someone cancels.',
  leaveWaitlist: 'Next: you can rejoin from Discover if a waitlist is still open (you would go to the back).',
  cancel: 'Next: the place is released. You can find another activity in Discover.',
  submitHours: 'Next: a coordinator reviews it. Until then it counts as pending, not verified.',
  acknowledge: 'Next: nothing more to do.'
};

const BACK_TEXT: Record<FlowKind, string> = {
  signUp: 'Sign-up cancelled. No changes made.',
  joinWaitlist: 'Waitlist request cancelled. No changes made.',
  leaveWaitlist: 'You are still on the waitlist. No changes made.',
  cancel: 'Your sign-up is unchanged. No changes made.'
};

const NEXT_STEPS: Record<string, string> = {
  notEligible: 'Next step: ask the charity\u2019s coordinator how to meet the requirement. You never need to upload or type documents here.',
  full: 'This activity filled and no waitlist is available. Look for another date or a similar activity.',
  overlap: 'Next step: pick a different time, or cancel the other in-person commitment first.',
  signUpClosed: 'Sign-up has closed. Look for another date.',
  cancelledByOrganiser: 'The organiser cancelled this activity. Look for another date.',
  alreadySignedUp: 'You are already signed up. See My volunteering.',
  alreadyWaitlisted: 'You are already on the waitlist. See My volunteering.'
};

const UNEXPECTED = 'The demo service failed unexpectedly. Nothing was changed. Try again.';

const duplicateTitle = (codes: ReadonlyArray<string> | undefined): string | undefined => {
  if (codes && codes.indexOf('alreadySignedUp') >= 0) return 'You\u2019re already signed up';
  if (codes && codes.indexOf('alreadyWaitlisted') >= 0) return 'You\u2019re already on the waitlist';
  return undefined;
};

const failedTitle = (f: ServiceFailure): string =>
  duplicateTitle(f.check ? f.check.blockers.map((b) => b.code) : undefined) || 'That didn\u2019t go through';

export default function WriteFlow(props: IWriteFlowProps): React.ReactElement {
  const s = useStyles();
  const primaryStyles = usePrimaryStyles();
  const runtime = useRuntime();
  const { service } = runtime;
  const [step, setStep] = React.useState<Step>({ name: 'loading' });
  const [acknowledged, setAcknowledged] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const keyRef = React.useRef<string>(runtime.newKey(props.kind, props.activityId));
  const mounted = React.useRef(true);
  const effectiveRef = React.useRef<Effective | undefined>(undefined);
  const reportRef = React.useRef(props.onReport);
  reportRef.current = props.onReport;

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const report = (r: FlowReport): void => {
    if (reportRef.current) reportRef.current(r);
  };

  // Load the read-only review data. Nothing is written here.
  React.useEffect(() => {
    let live = true;
    setStep({ name: 'loading' });
    setAcknowledged(false);
    const fail = (message: string, retryable: boolean): void => {
      if (live) setStep({ name: 'loadError', message, retryable });
    };
    const run = async (): Promise<void> => {
      if (props.kind === 'cancel') {
        const r = await service.checkCancel(props.activityId);
        if (!live) return;
        if (!r.ok) fail(r.message, r.retryable);
        else if (!r.data.allowed) setStep({ name: 'blocked', messages: [r.data.reason || 'This sign-up can no longer be cancelled here.'] });
        else {
          setStep({ name: 'review', cancel: r.data });
          report({ phase: 'review', activityId: props.activityId, title: props.title });
        }
      } else if (props.kind === 'leaveWaitlist') {
        const r = await service.getOpportunity(props.activityId);
        if (!live) return;
        if (!r.ok) fail(r.message, r.retryable);
        else if (r.data.userState !== 'waitlisted') setStep({ name: 'blocked', messages: ['You are not on the waitlist for this activity, so there is nothing to leave.'] });
        else {
          setStep({ name: 'review', leave: r.data });
          report({ phase: 'review', activityId: props.activityId, title: props.title });
        }
      } else {
        const [r, o] = await Promise.all([service.checkSignUp(props.activityId), service.getOpportunity(props.activityId)]);
        if (!live) return;
        if (!r.ok) fail(r.message, r.retryable);
        else if (!o.ok) fail(o.message, o.retryable);
        else if (r.data.action === 'blocked') setStep({ name: 'blocked', messages: r.data.blockers.map((b) => b.message), codes: r.data.blockers.map((b) => b.code), opp: o.data });
        else {
          const effective = r.data.action;
          const changed =
            effective !== props.kind
              ? effective === 'joinWaitlist'
                ? 'This activity filled since the list loaded, so a place is no longer available. You can join the waitlist instead.'
                : 'A place is now available, so you can sign up directly instead of joining the waitlist.'
              : undefined;
          setStep({ name: 'review', signUp: r.data, effective, changed, opp: o.data });
          effectiveRef.current = effective;
          report({ phase: 'review', activityId: props.activityId, title: props.title });
        }
      }
    };
    run().catch(() => fail(UNEXPECTED, true));
    return () => {
      live = false;
    };
  }, [props.kind, props.activityId, attempt, service]);

  // Move focus to the step heading whenever the step changes.
  React.useEffect(() => {
    if (step.name !== 'loading' && step.name !== 'submitting' && headingRef.current) headingRef.current.focus();
  }, [step.name]);

  const back = (): void => {
    const r: FlowReport = { phase: 'back', activityId: props.activityId };
    runtime.announce(BACK_TEXT[props.kind], 'info');
    report(r);
    props.onClose(r);
  };

  const done = (receipt: Receipt): void => {
    props.onClose({ phase: 'done', receipt });
  };

  const submitting = React.useRef(false);
  const releaseSubmit = (): void => {
    submitting.current = false;
  };

  const confirmOnce = async (): Promise<void> => {
    if (step.name !== 'review' && step.name !== 'failed') return;
    const effective: Effective | undefined = step.name === 'review' ? step.effective : effectiveRef.current;
    effectiveRef.current = effective;
    setStep({ name: 'submitting' });
    let result: ServiceResult<{ receipt: Receipt; replayed: boolean }>;
    try {
      const key = keyRef.current;
      if (props.kind === 'cancel') result = await service.cancelCommitment({ activityId: props.activityId, idempotencyKey: key });
      else if (props.kind === 'leaveWaitlist') result = await service.leaveWaitlist({ opportunityId: props.activityId, idempotencyKey: key });
      else if ((effective || props.kind) === 'joinWaitlist') result = await service.joinWaitlist({ opportunityId: props.activityId, idempotencyKey: key });
      else result = await service.confirmSignUp({ opportunityId: props.activityId, idempotencyKey: key, acknowledgeOverlapWarning: acknowledged });
    } catch {
      if (!mounted.current) return;
      const failure: ServiceFailure = { ok: false, code: 'serviceError', message: UNEXPECTED, retryable: true };
      setStep({ name: 'failed', failure });
      report({ phase: 'failed', activityId: props.activityId, message: failure.message });
      runtime.announce(failure.message, 'error');
      return;
    }
    if (!mounted.current) return;
    if (result.ok) {
      setStep({ name: 'receipt', receipt: result.data.receipt, replayed: result.data.replayed });
      report({ phase: 'done', receipt: result.data.receipt });
      runtime.announce(RECEIPT_TITLES[result.data.receipt.action] + '. Receipt ' + result.data.receipt.id + '.', 'success');
      runtime.bump();
    } else {
      setStep({ name: 'failed', failure: result });
      report({ phase: 'failed', activityId: props.activityId, message: result.message });
      runtime.announce(result.message, 'error');
      if (result.code === 'capacityLost' || result.code === 'capacityAvailable') runtime.bump();
    }
  };

  const confirm = (): Promise<void> => {
    if (submitting.current) return Promise.resolve();
    submitting.current = true;
    return confirmOnce().then(releaseSubmit, releaseSubmit);
  };

  // In the side panel the X in the header replaces the Back/Close button. It runs the same handler, so it gives the same feedback.
  const heading = (text: string, closeLabel?: string): React.ReactElement => {
    const h = (
      <h3 className={s.heading} tabIndex={-1} ref={headingRef}>
        {text}
      </h3>
    );
    if (!props.inDialog || !closeLabel) return h;
    return (
      <div className={s.headerRow}>
        {h}
        <Button appearance="subtle" icon={<DismissRegular />} aria-label={closeLabel} title={closeLabel} onClick={back} />
      </div>
    );
  };

  const back_ = (label: string = 'Back'): React.ReactElement | undefined =>
    props.inDialog ? undefined : (
      <Button appearance="secondary" icon={<ArrowLeftRegular />} onClick={back}>
        {label}
      </Button>
    );

  const flowTitle = TITLES[props.kind];

  if (step.name === 'loading') {
    return (
      <div className={s.root} data-testid="write-flow" data-step="loading">
        <Spinner size="small" label={'Checking the latest details for ' + props.title + '\u2026'} labelPosition="after" />
      </div>
    );
  }

  if (step.name === 'loadError') {
    return (
      <div className={s.root} data-testid="write-flow" data-step="error">
        {heading('Could not check this activity', 'Close')}
        <Notice tone="error" role="alert">{step.message}</Notice>
        <div className={mergeClasses(s.actions, props.inDialog && s.dialogActions)}>
          {step.retryable ? <Button appearance="primary" className={primaryStyles.primary} onClick={() => setAttempt((a) => a + 1)}>Try again</Button> : undefined}
          {back_('Close')}
        </div>
      </div>
    );
  }

  if (step.name === 'blocked') {
    return (
      <div className={s.root} data-testid="write-flow" data-step="blocked">
        {heading(duplicateTitle(step.codes) || 'You can\u2019t do this right now', 'Close')}
        <Notice tone="warning" title={props.title}>
          {'This request can\u2019t go ahead.'}
        </Notice>
        <ul className={s.list}>
          {step.messages.map((m) => (
            <li key={m}>{displayText(m)}</li>
          ))}
        </ul>
        {(step.codes || []).filter((c) => NEXT_STEPS[c]).map((c) => (
          <p key={c} className={s.muted} data-testid="next-step">{NEXT_STEPS[c]}</p>
        ))}
        <div className={mergeClasses(s.actions, props.inDialog && s.dialogActions)}>{back_('Close')}</div>
      </div>
    );
  }

  if (step.name === 'receipt') {
    return (
      <div className={s.root} data-testid="write-flow" data-step="receipt">
        {heading(RECEIPT_TITLES[step.receipt.action])}
        <div className={s.receipt} data-testid="receipt">
          <span className={s.receiptId}>Receipt {step.receipt.id}</span>
          <span>{step.receipt.subjectTitle}</span>
          <span className={s.muted}>{step.receipt.note}</span>
          <span className={s.hint}>{step.receipt.at}{step.replayed ? ' ' + MIDDOT + ' already recorded, nothing changed again' : ''}</span>
          <span className={s.muted} data-testid="receipt-next">{RECEIPT_NEXT[step.receipt.action]}</span>
        </div>
        <div className={mergeClasses(s.actions, props.inDialog && s.dialogActions)}>
          <Button appearance="primary" className={primaryStyles.primary} icon={<CheckmarkCircleRegular />} onClick={() => done(step.receipt)}>Done</Button>
        </div>
      </div>
    );
  }

  if (step.name === 'submitting') {
    return (
      <div className={s.root} data-testid="write-flow" data-step="submitting">
        <Spinner size="small" label={'Saving\u2026 please wait'} labelPosition="after" />
      </div>
    );
  }

  if (step.name === 'failed') {
    const f = step.failure;
    const refresh = f.code === 'capacityLost' || f.code === 'capacityAvailable';
    return (
      <div className={s.root} data-testid="write-flow" data-step="failed">
        {heading(failedTitle(f), 'Close')}
        <Notice tone="error" role="alert" title="Nothing was changed">{f.message}</Notice>
        <div className={mergeClasses(s.actions, props.inDialog && s.dialogActions)}>
          {refresh ? <Button appearance="primary" className={primaryStyles.primary} onClick={() => setAttempt((a) => a + 1)}>Check again</Button> : undefined}
          {!refresh && f.retryable ? <Button appearance="primary" className={primaryStyles.primary} onClick={() => { confirm().catch(() => undefined); }}>Try again</Button> : undefined}
          {back_('Close')}
        </div>
      </div>
    );
  }

  // review
  const sc = step.signUp;
  const needsAck = !!sc && sc.requiresAcknowledgement && (step.effective || props.kind) === 'signUp';
  const confirmDisabled = needsAck && !acknowledged;
  const effectiveKind: FlowKind = props.kind === 'signUp' || props.kind === 'joinWaitlist' ? (step.effective || props.kind) : props.kind;
  return (
    <div className={s.root} data-testid="write-flow" data-step="review" data-kind={effectiveKind}>
      {heading(effectiveKind !== props.kind ? TITLES[effectiveKind] : flowTitle, props.kind === 'cancel' ? 'Keep my sign-up' : 'Back')}
      <p className={s.muted}>
        {props.title}
      </p>
      {props.inDialog ? <span className={s.hint}>Scroll to see all review details.</span> : undefined}
      {step.changed ? <Notice tone="warning" title="Things changed">{step.changed}</Notice> : undefined}
      {sc && step.opp ? (
        <dl className={s.facts} data-testid="review-details">
          <dt className={s.dt}>Charity</dt>
          <dd className={s.dd}>{step.opp.charityName}</dd>
          <dt className={s.dt}>When</dt>
          <dd className={s.dd}>{formatShortDate(step.opp.date)} {MIDDOT} {timeRange(step.opp.start, step.opp.end)}</dd>
          <dt className={s.dt}>Where</dt>
          <dd className={s.dd}>{step.opp.format === 'virtual' ? 'Online. The joining link is shared after you are confirmed.' : step.opp.area + ' (demo area). The exact meeting point is shared after you are confirmed.'}</dd>
          <dt className={s.dt}>Capacity</dt>
          <dd className={s.dd} data-testid="review-capacity">
            {step.opp.taken} of {step.opp.capacity} places taken {MIDDOT}{' '}
            {effectiveKind === 'joinWaitlist' ? 'none left; this activity is full' : sc.spacesLeft + (sc.spacesLeft === 1 ? ' space left' : ' spaces left')} {MIDDOT}{' '}
            {step.opp.needsVolunteers ? 'needs ' + (step.opp.minimum - step.opp.taken) + ' more to go ahead (minimum ' + step.opp.minimum + ')' : 'minimum of ' + step.opp.minimum + ' met'}
          </dd>
          {sc.waitlistIfJoined && effectiveKind === 'joinWaitlist' ? (
            <>
              <dt className={s.dt}>Waitlist</dt>
              <dd className={s.dd}>You would be {sc.waitlistIfJoined.position} of {sc.waitlistIfJoined.total}. {sc.waitlistIfJoined.note.replace(/^Position \d+ of \d+ \u2014 /, '')}</dd>
            </>
          ) : undefined}
          {detailRows(step.opp).filter((r) => ['Commitment', 'Requirements', 'Accessibility', 'Cancellation'].indexOf(r.label) >= 0).map((r) => (
            <React.Fragment key={r.label}>
              <dt className={s.dt}>{r.label}</dt>
              <dd className={s.dd}>{r.value}</dd>
            </React.Fragment>
          ))}
          <dt className={s.dt}>Demo data</dt>
          <dd className={s.dd}>Fictional charity and activity. Nothing here is a real booking.</dd>
        </dl>
      ) : undefined}
      {sc && sc.warnings.length > 0 ? (
        <Notice tone="warning" title="Check before you confirm">
          {sc.warnings.map((w) => w.message).join(' ')}
        </Notice>
      ) : undefined}
      {needsAck ? (
        <Checkbox
          checked={acknowledged}
          onChange={(_e, d) => setAcknowledged(d.checked === true)}
          label="I understand this overlaps another online commitment and still want to sign up."
        />
      ) : undefined}
      {step.cancel ? (
        <>
          <dl className={s.facts}>
            <dt className={s.dt}>Activity</dt>
            <dd className={s.dd}>{step.cancel.title}</dd>
            <dt className={s.dt}>If you cancel</dt>
            <dd className={s.dd}>{step.cancel.late ? 'Your place is released and the organiser is told.' : step.cancel.consequence}</dd>
          </dl>
          {step.cancel.late ? (
            <Notice tone="warning" title="Late cancellation">
              This is within 48 hours of the start, so it will be recorded as a late cancellation.
            </Notice>
          ) : undefined}
          {step.cancel.waitlistNote ? <Notice tone="info">{step.cancel.waitlistNote}</Notice> : undefined}
        </>
      ) : undefined}
      {step.leave ? (
        <dl className={s.facts}>
          <dt className={s.dt}>When</dt>
          <dd className={s.dd}>{formatShortDate(step.leave.date)} {MIDDOT} {timeRange(step.leave.start, step.leave.end)}</dd>
          <dt className={s.dt}>Your place</dt>
          <dd className={s.dd}>{step.leave.userWaitlistPosition || '?'} of {step.leave.waitlistTotal}. Leaving removes your place; joining again would put you at the back.</dd>
        </dl>
      ) : undefined}
      {confirmDisabled ? <span className={s.hint} data-testid="confirm-disabled-reason">Tick the box above to enable confirmation.</span> : undefined}
      <span className={s.hint}>Nothing is saved until you confirm.</span>
      <div className={mergeClasses(s.actions, props.inDialog && s.dialogActions)}>
        <Button appearance="primary" className={primaryStyles.primary} disabled={confirmDisabled} onClick={() => { confirm().catch(() => undefined); }} data-testid="confirm-write">
          {CONFIRM_LABELS[effectiveKind]}
        </Button>
        {back_(props.kind === 'cancel' ? 'Keep my sign-up' : 'Back')}
      </div>
    </div>
  );
}
