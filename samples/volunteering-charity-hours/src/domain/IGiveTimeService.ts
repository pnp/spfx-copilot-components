import { SearchRequest } from './query';
import { MyVolunteeringRequest } from './myVolunteering';
import {
  CancelCheck,
  DemoStatus,
  HoursDraft,
  HoursValidation,
  LogView,
  MyVolunteeringModel,
  OpportunityPage,
  OpportunityView,
  Receipt,
  SignUpCheck
} from './types';

export type ServiceErrorCode =
  | 'invalidRequest'
  | 'notFound'
  | 'blocked'
  | 'capacityLost'
  | 'capacityAvailable'
  | 'acknowledgementRequired'
  | 'hoursInvalid'
  | 'serviceError';

/** A failure never carries a receipt, so a caller cannot mistake it for a success. */
export interface ServiceFailure {
  ok: false;
  code: ServiceErrorCode;
  message: string;
  retryable: boolean;
  check?: SignUpCheck;
  cancelCheck?: CancelCheck;
  hoursValidation?: HoursValidation;
}

export interface ServiceSuccess<T> {
  ok: true;
  data: T;
}

export type ServiceResult<T> = ServiceSuccess<T> | ServiceFailure;

export interface SignUpRequest {
  opportunityId: string;
  idempotencyKey: string;
  /** Only meaningful when the review step showed a virtual-overlap warning. */
  acknowledgeOverlapWarning?: boolean;
}

export interface WaitlistRequest {
  opportunityId: string;
  idempotencyKey: string;
}

export interface CancelRequest {
  activityId: string;
  idempotencyKey: string;
}

export interface SubmitHoursRequest {
  draft: HoursDraft;
  idempotencyKey: string;
}

export interface AcknowledgeNoticeRequest {
  noticeId: string;
  idempotencyKey: string;
  acknowledgeOverlapWarning?: boolean;
}

export interface WriteReceipt {
  receipt: Receipt;
  /** True when the same idempotency key had already produced this receipt; nothing changed again. */
  replayed: boolean;
}

export interface SignUpReceipt extends WriteReceipt {
  opportunity: OpportunityView;
}

export interface HoursReceipt extends WriteReceipt {
  log: LogView;
}

export interface IGiveTimeService {
  getDemoStatus(): Promise<ServiceResult<DemoStatus>>;
  searchOpportunities(request: SearchRequest): Promise<ServiceResult<OpportunityPage>>;
  getOpportunity(id: string): Promise<ServiceResult<OpportunityView>>;
  /** Read-only review data for a sign-up or waitlist join. Writes nothing. */
  checkSignUp(opportunityId: string): Promise<ServiceResult<SignUpCheck>>;
  /** Re-checks capacity, eligibility, duplicates and overlaps, then confirms. */
  confirmSignUp(request: SignUpRequest): Promise<ServiceResult<SignUpReceipt>>;
  joinWaitlist(request: WaitlistRequest): Promise<ServiceResult<SignUpReceipt>>;
  leaveWaitlist(request: WaitlistRequest): Promise<ServiceResult<SignUpReceipt>>;
  checkCancel(activityId: string): Promise<ServiceResult<CancelCheck>>;
  cancelCommitment(request: CancelRequest): Promise<ServiceResult<WriteReceipt>>;
  getMyVolunteering(request: MyVolunteeringRequest): Promise<ServiceResult<MyVolunteeringModel>>;
  validateHours(draft: HoursDraft): Promise<ServiceResult<HoursValidation>>;
  submitHours(request: SubmitHoursRequest): Promise<ServiceResult<HoursReceipt>>;
  acknowledgeNotice(request: AcknowledgeNoticeRequest): Promise<ServiceResult<WriteReceipt>>;
  resetDemo(): Promise<ServiceResult<{ cleared: number }>>;
}

/** The same contract, synchronous. The mock's rules are written against this; the service wraps it. */
export type IGiveTimeEngine = {
  [K in keyof IGiveTimeService]: IGiveTimeService[K] extends (...args: infer A) => Promise<infer R>
    ? (...args: A) => R
    : never;
};

export const GIVETIME_METHODS: ReadonlyArray<keyof IGiveTimeService> = [
  'getDemoStatus',
  'searchOpportunities',
  'getOpportunity',
  'checkSignUp',
  'confirmSignUp',
  'joinWaitlist',
  'leaveWaitlist',
  'checkCancel',
  'cancelCommitment',
  'getMyVolunteering',
  'validateHours',
  'submitHours',
  'acknowledgeNotice',
  'resetDemo'
];

export const failure = (
  code: ServiceErrorCode,
  message: string,
  retryable: boolean = false,
  extra: Partial<ServiceFailure> = {}
): ServiceFailure => ({ ...extra, ok: false, code, message, retryable });

export const success = <T>(data: T): ServiceSuccess<T> => ({ ok: true, data });
