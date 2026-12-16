import { SPHttpClient, type MSGraphClientFactory } from '@microsoft/sp-http';

import { SITE_URL, LIST_TITLE } from '../config';
import type { ICurrentUser, INewItRequest } from '../models/IItRequest';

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
}
