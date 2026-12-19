import { SPHttpClient, type MSGraphClientFactory } from '@microsoft/sp-http';

import { SITE_URL, LIST_TITLE } from '../config';
import type { ICurrentUser, IItRequest, INewItRequest, IRequestFilter, Status } from '../models/IItRequest';

// Every SharePoint REST and Microsoft Graph call in the solution lives
// here. The Copilot component wrappers create one of these from the SPFx
// context; the React components never see it.
export class ItRequestsService {
  private readonly listUrl: string = `${SITE_URL}/_api/web/lists/getbytitle('${LIST_TITLE}')`;

  public constructor(
    private readonly spHttpClient: Pick<SPHttpClient, 'get' | 'post'>,
    private readonly graphClientFactory: Pick<MSGraphClientFactory, 'getClient'>
  ) {}

  // Signed-in user's profile from Microsoft Graph (User.Read).
  public async getCurrentUser(): Promise<ICurrentUser> {
    const graph = await this.graphClientFactory.getClient('3');
    return graph.api('/me').select('id,displayName,mail,department').get();
  }

  // Signed-in user's manager. Graph returns 404 when there's no manager,
  // so return an empty string instead of failing the whole form.
  public async getManagerName(): Promise<string> {
    try {
      const graph = await this.graphClientFactory.getClient('3');
      const manager: { displayName: string } = await graph.api('/me/manager').select('displayName').get();
      return manager.displayName;
    } catch {
      return '';
    }
  }

  // Add a request to the list and return the new item ID.
  public async createRequest(request: INewItRequest, user: ICurrentUser, managerName: string): Promise<number> {
    const response = await this.spHttpClient.post(`${this.listUrl}/items`, SPHttpClient.configurations.v1, {
      body: JSON.stringify({
        Title: request.title,
        Category: request.category,
        Priority: request.priority,
        DeviceOrApp: request.deviceOrApp,
        Description: request.description,
        Status: 'Pending',
        RequesterId: user.id,
        RequesterName: user.displayName,
        RequesterEmail: user.mail,
        Department: user.department,
        ManagerName: managerName
      })
    });
    if (!response.ok) {
      throw new Error(`Could not create the request (HTTP ${response.status}).`);
    }
    const item: { Id: number } = await response.json();
    return item.Id;
  }

  // Read requests, newest first. Filtering happens on the server so the
  // component only downloads the rows and columns it needs.
  public async getRequests(filter: IRequestFilter): Promise<IItRequest[]> {
    const select = 'Id,Title,Category,Priority,Description,Status,RequesterId,RequesterName,' +
      'Department,DeviceOrApp,ApproverComment,DecidedBy,Created';
    const filters: string[] = [];
    if (filter.requesterId) {
      filters.push(`RequesterId eq '${filter.requesterId}'`);
    }
    if (filter.createdSince) {
      filters.push(`Created ge datetime'${filter.createdSince.toISOString()}'`);
    }
    const where = filters.length > 0 ? `&$filter=${filters.join(' and ')}` : '';

    const response = await this.spHttpClient.get(
      `${this.listUrl}/items?$select=${select}${where}&$orderby=Created desc&$top=500`,
      SPHttpClient.configurations.v1
    );
    if (!response.ok) {
      throw new Error(`Could not load requests (HTTP ${response.status}).`);
    }
    const json: { value: Record<string, string | number | null>[] } = await response.json();

    // Map SharePoint's column names to the camelCase model.
    return json.value.map(item => ({
      id: item.Id as number,
      title: item.Title as string,
      category: item.Category as IItRequest['category'],
      priority: item.Priority as IItRequest['priority'],
      description: (item.Description as string) || '',
      status: item.Status as Status,
      requesterId: item.RequesterId as string,
      requesterName: item.RequesterName as string,
      department: (item.Department as string) || '',
      deviceOrApp: (item.DeviceOrApp as string) || '',
      approverComment: (item.ApproverComment as string) || '',
      decidedBy: (item.DecidedBy as string) || '',
      created: item.Created as string
    }));
  }

  // Approve or decline a request. MERGE updates only the fields we send.
  public async decideRequest(id: number, status: Status, comment: string, deciderName: string): Promise<void> {
    const response = await this.spHttpClient.post(`${this.listUrl}/items(${id})`, SPHttpClient.configurations.v1, {
      headers: { 'IF-MATCH': '*', 'X-HTTP-Method': 'MERGE' },
      body: JSON.stringify({
        Status: status,
        ApproverComment: comment,
        DecidedBy: deciderName,
        DecidedOn: new Date().toISOString()
      })
    });
    if (!response.ok) {
      throw new Error(`Could not save the decision (HTTP ${response.status}).`);
    }
  }
}
