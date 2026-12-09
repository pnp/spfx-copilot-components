import { SPHttpClient, type SPHttpClientResponse } from '@microsoft/sp-http';
import type { IConflictAction, IConflictReport, IPolicyConflict, TDecision } from '../models/IPolicyConflict';
import { getOutdatedDocument, type IConflictDataService } from './IConflictDataService';
import { normalizeReport } from './normalizeReport';

export const ACTIONS_LIST_TITLE = 'Policy Conflict Actions';
const REPORT_FOLDER_NAME = 'Policy Conflict Reports';

interface ISpFile {
  Name: string;
  ServerRelativeUrl: string;
  TimeLastModified: string;
}

interface ISpActionItem {
  Id: number;
  ConflictId: string;
  Topic: string;
  Decision: TDecision;
  OutdatedDocument?: string;
  DecisionNote?: string;
  TaskStatus?: 'Open' | 'Done';
  Created: string;
  Author?: { Title: string };
}

const FIELDS: string[] = [
  '<Field Type="Text" DisplayName="ConflictId" Name="ConflictId" StaticName="ConflictId" />',
  '<Field Type="Text" DisplayName="Topic" Name="Topic" StaticName="Topic" />',
  '<Field Type="Text" DisplayName="Decision" Name="Decision" StaticName="Decision" />',
  '<Field Type="Text" DisplayName="OutdatedDocument" Name="OutdatedDocument" StaticName="OutdatedDocument" />',
  '<Field Type="Note" DisplayName="DecisionNote" Name="DecisionNote" StaticName="DecisionNote" NumLines="6" />',
  '<Field Type="Choice" DisplayName="TaskStatus" Name="TaskStatus" StaticName="TaskStatus" Format="Dropdown"><Default>Open</Default><CHOICES><CHOICE>Open</CHOICE><CHOICE>Done</CHOICE></CHOICES></Field>'
];

const escapeOData = (value: string): string => value.replace(/'/g, "''");

/**
 * Reads the newest JSON report written by the policy-conflict-finder skill and
 * stores owner decisions in a "Policy Conflict Actions" list on the same site.
 * Read-only on documents: the only writes are to the actions list, which is
 * created on the first decision if it does not exist.
 */
export class SharePointConflictDataService implements IConflictDataService {
  public readonly sourceLabel: string = 'SharePoint';
  public readonly isLive: boolean = true;

  public constructor(
    private readonly _client: SPHttpClient,
    private readonly _siteUrl: string,
    private readonly _reportFolder: string,
    private readonly _reportPath?: string
  ) {}

  public async getReport(): Promise<IConflictReport> {
    const path = this._reportPath || await this._findNewestReport();
    const response = await this._client.get(
      `${this._siteUrl}/_api/web/GetFileByServerRelativePath(decodedurl='${escapeOData(path)}')/$value`,
      SPHttpClient.configurations.v1
    );
    await this._ensureOk(response, `Could not read the report file ${path}.`);
    const report = await response.json() as IConflictReport;
    if (!Array.isArray(report.conflicts)) {
      throw new Error(`${path} is not a Policy Conflict Finder JSON report.`);
    }
    return normalizeReport(report);
  }

  public async getActions(): Promise<IConflictAction[]> {
    const response = await this._client.get(
      `${this._siteUrl}/_api/web/lists/getbytitle('${ACTIONS_LIST_TITLE}')/items?$select=Id,ConflictId,Topic,Decision,OutdatedDocument,DecisionNote,TaskStatus,Created,Author/Title&$expand=Author&$orderby=Created desc&$top=500`,
      SPHttpClient.configurations.v1,
      { headers: { Accept: 'application/json;odata=nometadata' } }
    );
    if (response.status === 404) {
      return [];
    }
    await this._ensureOk(response, 'Could not read the actions list.');
    const body = await response.json() as { value: ISpActionItem[] };
    return body.value.map((item) => ({
      id: item.Id,
      conflictId: item.ConflictId,
      topic: item.Topic,
      decision: item.Decision,
      outdatedDocument: item.OutdatedDocument,
      note: item.DecisionNote,
      status: item.TaskStatus || 'Open',
      createdBy: item.Author?.Title,
      created: item.Created
    }));
  }

  public async saveDecision(conflict: IPolicyConflict, decision: TDecision, note: string): Promise<IConflictAction> {
    await this._ensureActionsList();
    const outdatedDocument = getOutdatedDocument(conflict, decision);
    const status: 'Open' | 'Done' = decision === 'Intended difference' ? 'Done' : 'Open';
    const title = outdatedDocument
      ? `Update ${outdatedDocument}: ${conflict.topic}`
      : `${decision}: ${conflict.topic}`;

    const response = await this._client.post(
      `${this._siteUrl}/_api/web/lists/getbytitle('${ACTIONS_LIST_TITLE}')/items`,
      SPHttpClient.configurations.v1,
      {
        headers: {
          Accept: 'application/json;odata=nometadata',
          'Content-Type': 'application/json;odata=nometadata'
        },
        body: JSON.stringify({
          Title: title.substring(0, 255),
          ConflictId: conflict.id,
          Topic: conflict.topic,
          Decision: decision,
          OutdatedDocument: outdatedDocument || '',
          DecisionNote: note,
          TaskStatus: status
        })
      }
    );
    await this._ensureOk(response, 'Could not save the decision.');
    const item = await response.json() as { Id: number; Created: string };
    return {
      id: item.Id,
      conflictId: conflict.id,
      topic: conflict.topic,
      decision,
      outdatedDocument,
      note,
      status,
      created: item.Created
    };
  }

  private async _findNewestReport(): Promise<string> {
    const response = await this._client.get(
      `${this._siteUrl}/_api/web/GetFolderByServerRelativePath(decodedurl='${escapeOData(this._reportFolder)}')/Files?$select=Name,ServerRelativeUrl,TimeLastModified&$orderby=TimeLastModified desc`,
      SPHttpClient.configurations.v1,
      { headers: { Accept: 'application/json;odata=nometadata' } }
    );
    await this._ensureOk(response, `Could not open the ${this._reportFolder} folder. Run the Policy Conflict Finder skill first.`);
    const body = await response.json() as { value: ISpFile[] };
    const newest = body.value.find((file) => /\.json$/i.test(file.Name));
    if (!newest) {
      throw new Error(`No JSON report was found in ${this._reportFolder}. Run the Policy Conflict Finder skill first.`);
    }
    return newest.ServerRelativeUrl;
  }

  private async _ensureActionsList(): Promise<void> {
    const check = await this._client.get(
      `${this._siteUrl}/_api/web/lists/getbytitle('${ACTIONS_LIST_TITLE}')?$select=Id`,
      SPHttpClient.configurations.v1,
      { headers: { Accept: 'application/json;odata=nometadata' } }
    );
    if (check.ok) {
      return;
    }

    const verbose = {
      Accept: 'application/json;odata=verbose',
      'Content-Type': 'application/json;odata=verbose'
    };
    const created = await this._client.post(
      `${this._siteUrl}/_api/web/lists`,
      SPHttpClient.configurations.v1,
      {
        headers: verbose,
        body: JSON.stringify({
          __metadata: { type: 'SP.List' },
          Title: ACTIONS_LIST_TITLE,
          Description: 'Decisions and fix tasks recorded from the Policy Conflict Board.',
          BaseTemplate: 100
        })
      }
    );
    await this._ensureOk(created, `Could not create the ${ACTIONS_LIST_TITLE} list.`);

    for (const schemaXml of FIELDS) {
      const field = await this._client.post(
        `${this._siteUrl}/_api/web/lists/getbytitle('${ACTIONS_LIST_TITLE}')/fields/createfieldasxml`,
        SPHttpClient.configurations.v1,
        {
          headers: verbose,
          body: JSON.stringify({
            parameters: {
              __metadata: { type: 'SP.XmlSchemaFieldCreationInformation' },
              SchemaXml: schemaXml,
              Options: 24
            }
          })
        }
      );
      await this._ensureOk(field, `Could not add a column to the ${ACTIONS_LIST_TITLE} list.`);
    }
  }

  private async _ensureOk(response: SPHttpClientResponse, message: string): Promise<void> {
    if (!response.ok) {
      let detail = '';
      try {
        detail = (await response.text()).substring(0, 300);
      } catch {
        detail = '';
      }
      throw new Error(`${message} (${response.status}) ${detail}`.trim());
    }
  }
}

export const REPORT_FOLDER = REPORT_FOLDER_NAME;
