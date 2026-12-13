// The one file you edit to point the solution at your tenant.
//
// A Copilot UX component isn't hosted on a SharePoint page, so it can't
// read "the current site" from the page. Set the absolute URL of the site
// that holds the IT Requests list here instead.
export const SITE_URL: string = 'https://contoso.sharepoint.com/sites/ZavaIT';

// Display name of the SharePoint list that stores every IT request.
export const LIST_TITLE: string = 'IT Requests';

// The service desk: the email addresses of the people who can approve or
// decline requests. Everyone else sees the queue as view only. Matching
// ignores case. Use each person's primary address (the `mail` property
// in Microsoft Graph), not an alias.
//
// Testing on your own? Add your address to see Approve and Decline, and
// remove it to see the view-only queue.
export const APPROVERS: string[] = [
  'you@contoso.com'
];
