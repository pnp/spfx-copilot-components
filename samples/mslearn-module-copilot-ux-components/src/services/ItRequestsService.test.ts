jest.mock('@microsoft/sp-http', () => ({
  SPHttpClient: { configurations: { v1: {} } }
}));

import type { ICurrentUser, INewItRequest } from '../models/IItRequest';
import { ItRequestsService } from './ItRequestsService';

describe('ItRequestsService HTTP failures', () => {
  const post = jest.fn();
  const get = jest.fn();
  const service = new ItRequestsService(
    { post, get },
    { getClient: jest.fn() }
  );
  const request: INewItRequest = {
    title: 'Replace laptop', category: 'Hardware', priority: 'Normal', deviceOrApp: '', description: ''
  };
  const user: ICurrentUser = { id: 'user-id', displayName: 'Test User', mail: 'user@example.com', department: 'IT' };

  beforeEach(() => jest.resetAllMocks());

  it('rejects a failed creation instead of returning an undefined request number', async () => {
    post.mockResolvedValue({ ok: false, status: 403, json: async () => ({ error: 'Forbidden' }) });
    await expect(service.createRequest(request, user, '')).rejects.toThrow('403');
  });

  it('rejects a failed decision instead of allowing a success notification', async () => {
    post.mockResolvedValue({ ok: false, status: 403 });
    await expect(service.decideRequest(7, 'Approved', '', user.displayName)).rejects.toThrow('403');
  });

  it('reports a failed read without attempting to map an error response', async () => {
    get.mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: 'Server error' }) });
    await expect(service.getRequests({})).rejects.toThrow('500');
  });

  it('preserves successful creation and no-content decisions', async () => {
    post.mockResolvedValueOnce({ ok: true, json: async () => ({ Id: 7 }) });
    await expect(service.createRequest(request, user, '')).resolves.toBe(7);
    post.mockResolvedValueOnce({ ok: true, status: 204 });
    await expect(service.decideRequest(7, 'Approved', '', user.displayName)).resolves.toBeUndefined();
  });
});
