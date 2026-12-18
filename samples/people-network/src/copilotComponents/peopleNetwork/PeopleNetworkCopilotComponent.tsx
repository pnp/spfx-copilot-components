import * as React from "react";
import { createRoot, type Root } from "react-dom/client";
import { BaseCopilotComponent, type ICopilotComponentHostContext } from "@microsoft/sp-copilot-component";
import type { MSGraphClientV3 } from "@microsoft/sp-http";
import { PeopleNetwork } from "../../webparts/peopleNetwork/components/PeopleNetwork";
import { clampPeopleCount } from "../../webparts/peopleNetwork/logic/limits";
import { loadNetwork, loadPhotoBlobs } from "../../webparts/peopleNetwork/logic/loadNetwork";
import { loadProfileExtras } from "../../webparts/peopleNetwork/logic/profile";
import { loadSkills } from "../../webparts/peopleNetwork/logic/skills";
import { type IBetaGraphReader, type IGraphReader, type ThemeName } from "../../webparts/peopleNetwork/model";
import { createBetaGraphReader, createGraphReader } from "../../webparts/peopleNetwork/services/graphClient";
import {
  canExpandToFullScreen,
  EXPAND_TO_FULL_SCREEN_LABEL,
  requestExpandToFullScreen
} from "../../webparts/peopleNetwork/logic/expandToFullScreen";
import { readToolArguments } from "./PeopleNetworkCopilotComponentProperties";

/**
 * Opens the same People Network view as the page web part.
 * Tool arguments are optional, so a prompt such as "show me my network" opens it immediately.
 */
export default class PeopleNetworkCopilotComponent extends BaseCopilotComponent<unknown> {
  private _root: Root | undefined;
  private _reader: IGraphReader | undefined;
  private _betaReader: IBetaGraphReader | undefined;

  protected async onInit(): Promise<void> {
    try {
      const client: MSGraphClientV3 = await this.context.msGraphClientFactory.getClient("3");
      this._reader = createGraphReader(client);
      this._betaReader = createBetaGraphReader(client);
    } catch (error) {
      console.error("[PeopleNetwork] Couldn't create the Microsoft Graph client.", error);
    }
    this._applyHostHeight();
    window.addEventListener("resize", this._onResize);
  }

  protected onHostContextChanged(_diff: Partial<ICopilotComponentHostContext>): void {
    this._applyHostHeight();
    this.render();
  }

  protected render(): void {
    const args = readToolArguments(this.properties);
    const reader = this._reader;
    const betaReader = this._betaReader;
    const element = React.createElement(PeopleNetwork, {
      peopleCount: clampPeopleCount(args.peopleCount || 15),
      initialTheme: readTheme(args.theme),
      load: (count: number) => {
        if (!reader) {
          return Promise.reject(new Error("Microsoft Graph is not available in this session."));
        }
        return loadNetwork(reader, count);
      },
      loadPhotos: (people: Array<{ id: string }>) => reader ? loadPhotoBlobs(reader, people) : Promise.resolve({}),
      loadSkills: (people: Array<{ id: string; self: boolean }>, onPerson: (id: string, skills: string[]) => void) =>
        betaReader ? loadSkills(betaReader, people, onPerson) : Promise.resolve({}),
      loadProfile: (person: { id: string; self: boolean; email?: string }) =>
        loadProfileExtras(reader, betaReader, person),
      canExpandToFullScreen: canExpandToFullScreen(this.hostContext),
      expandToFullScreenLabel: EXPAND_TO_FULL_SCREEN_LABEL,
      onExpandToFullScreen: canExpandToFullScreen(this.hostContext)
        ? () => requestExpandToFullScreen((mode) => this.requestDisplayModeAsync(mode))
        : undefined
    });
    if (!this._root) {
      this._root = createRoot(this.context.domElement);
    }
    this._root.render(element);
  }

  protected async onTeardown(): Promise<void> {
    window.removeEventListener("resize", this._onResize);
    if (this._root) {
      this._root.unmount();
      this._root = undefined;
    }
  }

  private readonly _onResize = (): void => {
    this._applyHostHeight();
  };

  private _applyHostHeight(): void {
    const element = this.context.domElement;
    const host = this.hostContext;
    const dims = host && host.containerDimensions;
    const mode = host && host.displayMode ? String(host.displayMode) : "";
    const view = element.ownerDocument.defaultView || window;
    const windowHeight = view.innerHeight || 800;
    const maxHeight = dims && typeof dims.maxHeight === "number" ? dims.maxHeight : 0;
    const boxHeight = dims && typeof dims.height === "number" ? dims.height : 0;
    const hostHeight = maxHeight || boxHeight;
    const height = mode.toLowerCase() === "fullscreen"
      ? Math.max(640, hostHeight, windowHeight - 200)
      : Math.max(640, hostHeight || 720);
    element.style.width = "100%";
    element.style.height = `${height}px`;
    element.style.minHeight = "0";
    element.style.overflow = "hidden";
    const reportedWidth = element.clientWidth || (dims && typeof dims.width === "number" ? dims.width : 0) || view.innerWidth || 960;
    this.requestSizeChangeAsync(Math.round(reportedWidth), Math.round(height)).catch(() => undefined);
  }
}

function readTheme(value: string): ThemeName {
  const key = value.toLowerCase();
  if (key === "daylight" || key === "globe" || key === "midnight") {
    return key;
  }
  if (key.indexOf("day") === 0) {
    return "daylight";
  }
  if (key.indexOf("globe") === 0) {
    return "globe";
  }
  return "midnight";
}
