import { createBrowserLibrary, parseBookmarks as parse } from "@alwith/module-browser/core"
import i18n from "i18next"

export { type SearchProvider, searchProviders, suggest, topSites } from "@alwith/module-browser/core"
const library = createBrowserLibrary(localStorage)
export const { libraryStore, visit, retitle, clearHistory, removeVisit, toggleBookmark, addBookmarks, setSearchProvider } = library
export const parseBookmarks = (file: string) => parse(file, i18n.t("browser.notBookmarkFile"))
if (import.meta.hot) import.meta.hot.dispose(library.dispose)
