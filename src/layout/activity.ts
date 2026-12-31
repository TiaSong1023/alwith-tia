import { createStore } from "@alwith/api/client"
import type { AppState, CodexClient, CodexClientState } from "@alwith/module-chat/client"
import { sessionNavigationStore, type SessionListClient } from "@alwith/module-chat/session-list"

// ALwith U admits live events and locally attached sessions, not the startup history snapshot.
function reconcile(state: AppState, events: readonly string[], previous: readonly string[]) {
  const eligible = new Set(events.filter(id => state.runStates[id]?.owner))
  for (const session of Object.values(state.sessions)) {
    if (session.attached && !session.restoring && !session.readOnly) eligible.add(session.id)
  }
  for (const id of eligible) {
    const record = state.runStates[id]
    if (!record || (record.reusableDraft && state.draftSessions[id] === undefined)) eligible.delete(id)
  }
  // Preserve keyboard positions for surviving activities and append newly admitted ones.
  const ids = previous.filter(id => eligible.delete(id))
  ids.push(...eligible)
  return ids.length === previous.length && ids.every((id, index) => id === previous[index]) ? previous : ids
}

/** Only sidebar controls see the filtered run states. Conversation history stays on the real client. */
export function createActivityClient(client: CodexClient) {
  const source = sessionNavigationStore(client)
  let previous = client.state
  let ids = reconcile(previous, source.get().activityOrder, [])
  const records = () => Object.fromEntries(ids.map(id => [id, client.state.runStates[id]]))
  const store = createStore<CodexClientState>({ ...previous, runStates: records() })
  const sidebar: SessionListClient = {
    get state() { return store.getState() },
    store: { ...store, setState: () => { throw new Error("Session list state is read-only") } },
    listSessions: options => client.listSessions(options),
    listArchived: options => client.listArchived(options),
    renameSession: (id, name) => client.renameSession(id, name),
    fork: (id, cwd) => client.fork(id, cwd),
    archive: id => client.archive(id),
    unarchive: id => client.unarchive(id),
    delete: id => client.delete(id),
    stopSession: id => client.stopSession(id),
    activityReply: id => client.activityReply(id),
    projectPath: cwd => client.projectPath(cwd)
  }
  const navigation = sessionNavigationStore(sidebar)
  function sync() {
    const state = client.state
    const next = reconcile(state, source.get().activityOrder, ids)
    const changed = ids !== next || previous.runStates !== state.runStates
    ids = next
    if (changed || previous !== state) {
      previous = state
      store.setState({ ...state, runStates: changed ? records() : sidebar.state.runStates }, true)
    }
    // The list, activity dot and keyboard shortcuts must see the same order.
    if (navigation.get().activityOrder !== ids) navigation.set({ activityOrder: ids })
  }
  sync()
  const stopOrder = source.subscribe(sync)
  const stopState = client.store.subscribe(sync)
  return { sidebar, dispose() { stopOrder(); stopState() } }
}
