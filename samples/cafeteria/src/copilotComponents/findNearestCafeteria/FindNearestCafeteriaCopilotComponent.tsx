import type { DeepReadonly } from "@microsoft/sp-copilot-component"
import {
  CafeteriaCopilotComponentBase,
  type ICafeteriaInitialNavState,
} from "../../shared/cafeteria/CafeteriaCopilotComponentBase"
import type { IFindNearestCafeteriaCopilotComponentProperties } from "./FindNearestCafeteriaCopilotComponentProperties"
import * as strings from "FindNearestCafeteriaCopilotComponentStrings"

export default class FindNearestCafeteriaCopilotComponent extends CafeteriaCopilotComponentBase<IFindNearestCafeteriaCopilotComponentProperties> {
  protected readonly strings = strings

  protected buildInitialNavState(
    properties: DeepReadonly<IFindNearestCafeteriaCopilotComponentProperties>,
  ): ICafeteriaInitialNavState {
    return {
      view: { name: "nearest", args: { ...properties } },
      listFilter: {},
      searchFilter: {},
    }
  }
}
