// Choice values for the IT Requests list. The arrays drive the form
// selects, the tabs, the chart keys, and the Zod enums in the tool schemas.
export const CATEGORIES = ['Hardware', 'Software', 'Access', 'Network', 'Other'] as const;
export const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'] as const;
export const STATUSES = ['Pending', 'Approved', 'Declined'] as const;

export type Category = typeof CATEGORIES[number];
export type Priority = typeof PRIORITIES[number];
export type Status = typeof STATUSES[number];

// One item in the IT Requests list. `id` is the list item ID, which is
// also the request number shown in the UI.
export interface IItRequest {
  id: number;
  title: string;
  category: Category;
  priority: Priority;
  description: string;
  status: Status;
  requesterId: string;
  requesterName: string;
  department: string;
  deviceOrApp: string;
  approverComment: string;
  decidedBy: string;
  created: string; // ISO date string
}

// What the user types into the request form.
export interface INewItRequest {
  title: string;
  category: Category;
  priority: Priority;
  deviceOrApp: string;
  description: string;
}

// The signed-in user, from Microsoft Graph /me.
export interface ICurrentUser {
  id: string;
  displayName: string;
  mail: string;
  department: string;
}

// Filters for ItRequestsService.getRequests(). Both are optional.
export interface IRequestFilter {
  requesterId?: string; // only this requester's items ("mine")
  createdSince?: Date;  // only items created on or after this date
}
