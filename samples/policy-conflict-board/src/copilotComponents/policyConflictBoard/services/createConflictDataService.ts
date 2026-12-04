import type { SPHttpClient } from '@microsoft/sp-http';
import type { IConflictDataService } from './IConflictDataService';
import { MockConflictDataService } from './MockConflictDataService';
import { REPORT_FOLDER, SharePointConflictDataService } from './SharePointConflictDataService';

export interface IConflictDataServiceOptions {
  useMock?: boolean | string;
  siteUrl?: string;
  libraryPath?: string;
  reportPath?: string;
  fallbackSiteUrl: string;
  spHttpClient: SPHttpClient;
}

const parseUseMock = (value: boolean | string | undefined): boolean => {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    return value.trim().toLowerCase() !== 'false';
  }
  return true;
};

const trimSlashes = (value: string): string => value.replace(/^\/+|\/+$/g, '');

export const createConflictDataService = (options: IConflictDataServiceOptions): IConflictDataService => {
  if (parseUseMock(options.useMock)) {
    return new MockConflictDataService();
  }

  const siteUrl = (options.siteUrl || options.fallbackSiteUrl).replace(/\/+$/, '');
  const siteServerRelative = new URL(siteUrl).pathname.replace(/\/+$/, '');
  const library = trimSlashes(options.libraryPath || 'Shared Documents');
  const reportFolder = `${siteServerRelative}/${library}/${REPORT_FOLDER}`;
  let reportPath = options.reportPath?.trim();
  if (reportPath && !reportPath.startsWith('/')) {
    reportPath = `${siteServerRelative}/${trimSlashes(reportPath)}`;
  }

  return new SharePointConflictDataService(options.spHttpClient, siteUrl, reportFolder, reportPath);
};
