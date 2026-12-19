import type { IConflictReport } from '../models/IPolicyConflict';

/**
 * Mock report that mirrors a real policy-conflict-finder run against four
 * sample documents (Travel Policy, Finance Expense SOP, Employee Handbook,
 * IT Acceptable Use Policy). All names are fictitious.
 */
export const getMockConflictReport = (): IConflictReport => ({
  library: 'Shared Documents/Policy Conflict Test',
  generated: '2026-11-30T19:49:00Z',
  documentsRead: 4,
  documentsSkipped: 0,
  rulesExtracted: 33,
  consistentTopics: 5,
  conflicts: [
    {
      id: 'expense-claim-deadline',
      topic: 'Expense claim deadline',
      severity: 'High',
      finding: 'Conflict',
      a: { document: 'Travel Policy', location: '3.3 Expense claims', quote: 'Expense claims must be submitted within 15 days of returning from travel.' },
      b: { document: 'Finance Expense SOP', location: '2.1 Submission', quote: 'Employees must submit expense reports within 30 days of the expense date.' },
      newer: 'A',
      newerBasis: 'Effective date (18 Nov 2026)',
      effect: 'An employee following the Finance SOP could submit claims up to 15 days late under the Travel Policy. The deadlines also count from different starting events.'
    },
    {
      id: 'domestic-meal-allowance',
      topic: 'Domestic meal allowance',
      severity: 'High',
      finding: 'Conflict',
      a: { document: 'Travel Policy', location: '3.1 Allowances table', quote: 'The daily meal allowance for domestic travel is USD 50.' },
      b: { document: 'Finance Expense SOP', location: '3 Allowances table', quote: 'Domestic meals: USD 40 per day' },
      newer: 'A',
      newerBasis: 'Effective date (18 Nov 2026)',
      effect: 'Finance may reject USD 10 per day that the Travel Policy allows.'
    },
    {
      id: 'international-approver',
      topic: 'International travel approver',
      severity: 'High',
      finding: 'Conflict',
      a: { document: 'Travel Policy', location: '4 Approvals', quote: 'International travel must be approved by the department head.' },
      b: { document: 'Employee Handbook', location: '6.2 Business travel', quote: 'International trips need approval from your line manager.' },
      newer: 'A',
      newerBasis: 'Effective date (18 Nov 2026)',
      effect: 'Trips approved only by a line manager would lack the sign-off the Travel Policy requires.'
    },
    {
      id: 'premium-economy-threshold',
      topic: 'Premium economy eligibility',
      severity: 'Medium',
      finding: 'Conflict',
      a: { document: 'Travel Policy', location: '2.1 Class of travel', quote: 'Premium economy is allowed for flights over 6 hours.' },
      b: { document: 'Employee Handbook', location: '6.1 Booking travel', quote: 'You may book premium economy for flights longer than 8 hours.' },
      newer: 'A',
      newerBasis: 'Effective date (18 Nov 2026)',
      effect: 'Flights between 6 and 8 hours are eligible under one document and not the other.'
    },
    {
      id: 'booking-portal',
      topic: 'Booking channel',
      severity: 'Medium',
      finding: 'Conflict',
      a: { document: 'Travel Policy', location: '2.2 Booking', quote: 'All travel must be booked through the company travel portal.' },
      b: { document: 'Employee Handbook', location: '6.1 Booking travel', quote: 'You may use the travel portal or book directly with the airline.' },
      newer: 'A',
      newerBasis: 'Effective date (18 Nov 2026)',
      effect: 'Direct bookings allowed by the Handbook break the Travel Policy requirement.'
    }
  ]
});
