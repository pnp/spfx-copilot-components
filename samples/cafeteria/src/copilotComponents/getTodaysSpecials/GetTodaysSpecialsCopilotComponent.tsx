import type { DeepReadonly } from "@microsoft/sp-copilot-component"
import {
  CafeteriaCopilotComponentBase,
  type ICafeteriaInitialNavState,
} from "../../shared/cafeteria/CafeteriaCopilotComponentBase"
import type { IGetTodaysSpecialsCopilotComponentProperties } from "./GetTodaysSpecialsCopilotComponentProperties"
import * as strings from "GetTodaysSpecialsCopilotComponentStrings"

export default class GetTodaysSpecialsCopilotComponent extends CafeteriaCopilotComponentBase<IGetTodaysSpecialsCopilotComponentProperties> {
  protected readonly strings = strings

  protected buildInitialNavState(
    properties: DeepReadonly<IGetTodaysSpecialsCopilotComponentProperties>,
  ): ICafeteriaInitialNavState {
    return {
      view: { name: "specials", args: { ...properties } },
      listFilter: {},
      searchFilter: {},
    }
  }
}
