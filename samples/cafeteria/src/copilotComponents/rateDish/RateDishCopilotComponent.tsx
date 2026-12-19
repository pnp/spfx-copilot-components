import type { DeepReadonly } from "@microsoft/sp-copilot-component"
import {
  CafeteriaCopilotComponentBase,
  type ICafeteriaInitialNavState,
} from "../../shared/cafeteria/CafeteriaCopilotComponentBase"
import type { IRateDishCopilotComponentProperties } from "./RateDishCopilotComponentProperties"
import * as strings from "RateDishCopilotComponentStrings"

export default class RateDishCopilotComponent extends CafeteriaCopilotComponentBase<IRateDishCopilotComponentProperties> {
  protected readonly strings = strings

  protected buildInitialNavState(
    properties: DeepReadonly<IRateDishCopilotComponentProperties>,
  ): ICafeteriaInitialNavState {
    return {
      view: { name: "rate-dish", args: { ...properties } },
      listFilter: {},
      searchFilter: {},
    }
  }
}
