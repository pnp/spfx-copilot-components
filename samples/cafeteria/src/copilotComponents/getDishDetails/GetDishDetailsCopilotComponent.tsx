import type { DeepReadonly } from "@microsoft/sp-copilot-component"
import {
  CafeteriaCopilotComponentBase,
  type ICafeteriaInitialNavState,
} from "../../shared/cafeteria/CafeteriaCopilotComponentBase"
import type { IGetDishDetailsCopilotComponentProperties } from "./GetDishDetailsCopilotComponentProperties"
import * as strings from "GetDishDetailsCopilotComponentStrings"

export default class GetDishDetailsCopilotComponent extends CafeteriaCopilotComponentBase<IGetDishDetailsCopilotComponentProperties> {
  protected readonly strings = strings

  protected buildInitialNavState(
    properties: DeepReadonly<IGetDishDetailsCopilotComponentProperties>,
  ): ICafeteriaInitialNavState {
    return {
      view: { name: "dish-details", args: { ...properties } },
      listFilter: {},
      searchFilter: {},
    }
  }
}
