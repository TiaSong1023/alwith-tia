import { createDownloadLibrary } from "@alwith/module-browser/core"

const library = createDownloadLibrary(localStorage)
export const { downloadStore, clearDownloads, recordDownload } = library
if (import.meta.hot) import.meta.hot.dispose(library.dispose)
