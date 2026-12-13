import type { DeepReadonly } from "@microsoft/sp-copilot-component"
import {
  CafeteriaCopilotComponentBase,
  type ICafeteriaInitialNavState,
} from "../../shared/cafeteria/CafeteriaCopilotComponentBase"
import type { IGetWeeklyMenuCopilotComponentProperties } from "./GetWeeklyMenuCopilotComponentProperties"
import * as strings from "GetWeeklyMenuCopilotComponentStrings"

export default class GetWeeklyMenuCopilotComponent extends CafeteriaCopilotComponentBase<IGetWeeklyMenuCopilotComponentProperties> {
  protected readonly strings = strings

  protected buildInitialNavState(
    properties: DeepReadonly<IGetWeeklyMenuCopilotComponentProperties>,
  ): ICafeteriaInitialNavState {
    return {
      view: { name: "weekly-menu", args: { ...properties } },
      listFilter: {},
      searchFilter: {},
    }
  }
}
