import type {
  ICafeteria,
  IDishRating,
  IFindNearestCafeteriaArgs,
  IGetCafeteriaDetailsArgs,
  IGetDishDetailsArgs,
  IGetMenuArgs,
  IGetTodaysSpecialsArgs,
  IGetWeeklyMenuArgs,
  IListCafeteriasFilter,
  IMenuItem,
  INearbyCafeteria,
  ILunchSuggestion,
  IRateDishArgs,
  ISearchMenuItemsFilter,
  ISpecialMenuItem,
  ISuggestLunchArgs,
  IWeeklyMenuDay,
} from "../models"

/**
 * Data access contract for the cafeteria domain. `services/index.ts#getDataService`
 * is the single place that chooses an implementation — swapping the synthetic
 * implementation for a SharePoint-list-backed one later only touches that file.
 */
export interface ICafeteriaDataService {
  listCafeterias(filter?: IListCafeteriasFilter): Promise<ICafeteria[]>
  getCafeteriaDetails(args: IGetCafeteriaDetailsArgs): Promise<ICafeteria | undefined>
  /** Returns undefined items when no menu is published for the cafeteria/date (F12 empty state), distinct from an empty array. */
  getMenu(args: IGetMenuArgs): Promise<{ published: boolean; items: IMenuItem[] }>
  searchMenuItems(
    filter: ISearchMenuItemsFilter,
  ): Promise<Array<{ cafeteria: ICafeteria; items: IMenuItem[]; menuPublished: boolean }>>
  getWeeklyMenu(args: IGetWeeklyMenuArgs): Promise<IWeeklyMenuDay[]>
  suggestLunch(args: ISuggestLunchArgs): Promise<ILunchSuggestion | undefined>
  getDishDetails(args: IGetDishDetailsArgs): Promise<IMenuItem[]>
  findNearestCafeteria(args: IFindNearestCafeteriaArgs): Promise<INearbyCafeteria[]>
  getTodaysSpecials(args: IGetTodaysSpecialsArgs): Promise<ISpecialMenuItem[]>
  rateDish(args: IRateDishArgs): Promise<IDishRating>
}
