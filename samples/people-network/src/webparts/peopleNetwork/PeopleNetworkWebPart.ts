import * as React from "react";
import { createRoot, type Root } from "react-dom/client";
import { Version } from "@microsoft/sp-core-library";
import {
  PropertyPaneDropdown,
  PropertyPaneTextField,
  type IPropertyPaneConfiguration
} from "@microsoft/sp-property-pane";
import { BaseClientSideWebPart } from "@microsoft/sp-webpart-base";
import type { MSGraphClientV3 } from "@microsoft/sp-http";
import * as strings from "PeopleNetworkWebPartStrings";
import { PeopleNetwork } from "./components/PeopleNetwork";
import { clampPeopleCount } from "./logic/limits";
import { loadNetwork, loadPhotoBlobs } from "./logic/loadNetwork";
import { emptyProfileExtras, loadProfileExtras } from "./logic/profile";
import { loadSkills } from "./logic/skills";
import { type IBetaGraphReader, type IGraphReader, type ThemeName } from "./model";
import { createBetaGraphReader, createGraphReader } from "./services/graphClient";

export interface IPeopleNetworkWebPartProps {
  peopleCount: number | string;
  theme: string;
}

export default class PeopleNetworkWebPart extends BaseClientSideWebPart<IPeopleNetworkWebPartProps> {
  private _root: Root | undefined;
  private _reader: IGraphReader | undefined;
  private _betaReader: IBetaGraphReader | undefined;

  public render(): void {
    const reader = this._reader;
    const betaReader = this._betaReader;
    const element = React.createElement(PeopleNetwork, {
      peopleCount: clampPeopleCount(this.properties.peopleCount),
      initialTheme: readTheme(this.properties.theme),
      load: (count: number) => {
        if (!reader) {
          return Promise.reject(new Error("Microsoft Graph is not available in this session."));
        }
        return loadNetwork(reader, count);
      },
      loadPhotos: (people: Array<{ id: string }>) => {
        if (!reader) {
          return Promise.resolve({});
        }
        return loadPhotoBlobs(reader, people);
      },
      loadSkills: (people: Array<{ id: string; self: boolean }>, onPerson: (id: string, skills: string[]) => void) => {
        if (!betaReader) {
          return Promise.resolve({});
        }
        return loadSkills(betaReader, people, onPerson);
      },
      loadProfile: (person: { id: string; self: boolean; email?: string }) => {
        if (!reader && !betaReader) {
          return Promise.resolve(emptyProfileExtras());
        }
        return loadProfileExtras(reader, betaReader, person);
      }
    });
    if (!this._root) {
      this._root = createRoot(this.domElement);
    }
    this.domElement.style.height = "80vh";
    this.domElement.style.minHeight = "720px";
    this._root.render(element);
  }

  protected onInit(): Promise<void> {
    return this.context.msGraphClientFactory.getClient("3").then((client: MSGraphClientV3) => {
      this._reader = createGraphReader(client);
      this._betaReader = createBetaGraphReader(client);
    }).catch((error: unknown) => {
      console.error("[PeopleNetwork] Couldn't create the Microsoft Graph client.", error);
    });
  }

  protected onDispose(): void {
    if (this._root) {
      this._root.unmount();
      this._root = undefined;
    }
  }

  protected get dataVersion(): Version {
    return Version.parse("1.0");
  }

  protected get disableReactivePropertyChanges(): boolean {
    return true;
  }

  protected onAfterPropertyPaneChangesApplied(): void {
    this.render();
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    return {
      pages: [
        {
          header: { description: strings.PropertyPaneDescription },
          groups: [
            {
              groupName: strings.BasicGroupName,
              groupFields: [
                PropertyPaneTextField("peopleCount", {
                  label: strings.PeopleCountLabel,
                  description: strings.PeopleCountDescription
                }),
                PropertyPaneDropdown("theme", {
                  label: strings.ThemeLabel,
                  options: [
                    { key: "midnight", text: strings.ThemeMidnight },
                    { key: "daylight", text: strings.ThemeDaylight },
                    { key: "globe", text: strings.ThemeGlobe }
                  ]
                })
              ]
            }
          ]
        }
      ]
    };
  }
}

function readTheme(value: string | undefined): ThemeName {
  if (value === "daylight" || value === "globe" || value === "midnight") {
    return value;
  }
  return "midnight";
}
