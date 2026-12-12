import type { DeepReadonly } from "@microsoft/sp-copilot-component"
import {
  CafeteriaCopilotComponentBase,
  type ICafeteriaInitialNavState,
} from "../../shared/cafeteria/CafeteriaCopilotComponentBase"
import type { ISuggestLunchCopilotComponentProperties } from "./SuggestLunchCopilotComponentProperties"
import * as strings from "SuggestLunchCopilotComponentStrings"

export default class SuggestLunchCopilotComponent extends CafeteriaCopilotComponentBase<ISuggestLunchCopilotComponentProperties> {
  protected readonly strings = strings

  protected buildInitialNavState(
    properties: DeepReadonly<ISuggestLunchCopilotComponentProperties>,
  ): ICafeteriaInitialNavState {
    return {
      view: { name: "suggest-lunch", args: {
        dietaryTags: properties.dietaryTags ? [...properties.dietaryTags] : undefined,
        maxPrice: properties.maxPrice,
        excludeDishIds: properties.excludeDishIds ? [...properties.excludeDishIds] : undefined,
      } },
      listFilter: {},
      searchFilter: {},
    }
  }
}
