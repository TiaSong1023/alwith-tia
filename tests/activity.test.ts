import { expect, test } from "bun:test"
import type { SessionRunState } from "@alwith/api"
import { CodexClient, createSession } from "@alwith/module-chat/client"
import { ActivityList, SessionListProvider, sessionNavigationStore } from "@alwith/module-chat/session-list"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createActivityClient } from "../src/layout/activity"

function setup() {
  const client = new CodexClient(async () => { throw new Error("Unexpected Runtime connection") },
    { agentId: "codex", launch: { engine: "codex" } })
  const { sidebar } = createActivityClient(client)
  const order = () => sessionNavigationStore(sidebar).get().activityOrder
  return { client, sidebar, order }
}

function record(sessionId: string, state: SessionRunState["state"] = "idle", owner = "stdio"): SessionRunState {
  return {
    sessionId, state, owner, title: sessionId, cwd: "/test", reusableDraft: false,
    since: 1, lastActivityAt: 1, version: 1, interruption: null,
    tasks: [], listeningPorts: [], executionId: null, executionRole: null
  }
}

test("startup history and ownerless broadcasts stay out of Activity without changing conversation history", () => {
  const { client, sidebar, order } = setup()
  const historical = [record("old"), record("past", "done"), record("busy", "running")]
  client.store.setState({ sessionList: [{ sessionId: "old", title: "Earlier", updatedAt: null, cwd: "/test", archived: false }] })
  client.applyRunStates(historical, "snapshot")
  client.applyRunStates([...historical, record("detached", "done", "")])
  expect(order()).toEqual([])
  expect(sidebar.state.runStates).toEqual({})
  expect(sidebar.state.sessionList).toBe(client.state.sessionList)
  expect(Object.keys(client.state.runStates)).toHaveLength(4)
})

test.each([true, false])("opening history admits a connected session once restoration finishes, snapshot first %s", first => {
  const { client, sidebar, order } = setup()
  const records = [record("old"), record("readonly")]
  const old = { ...createSession("old", "/test"), attached: true }
  const readonly = { ...createSession("readonly", "/test"), attached: true, readOnly: true }
  if (first) client.applyRunStates(records, "snapshot")
  client.store.setState({ sessions: { old: { ...old, restoring: true }, readonly } })
  if (!first) client.applyRunStates(records, "snapshot")
  expect(order()).toEqual([])
  client.store.setState({ sessions: { old, readonly } })
  expect(order()).toEqual(["old"])
  expect(sidebar.state.runStates.old.state).toBe("idle")
  client.applyRunStates([records[1]])
  expect(order()).toEqual([])
})

test("new activity keeps its position when done or idle and leaves when its owner disconnects", () => {
  const { client, order } = setup()
  client.applyRunStates([record("old")], "snapshot")
  client.applyRunStates([record("old"), record("b", "running")])
  client.applyRunStates([record("old"), record("a", "requires_action"), record("b", "done")])
  expect(order()).toEqual(["b", "a"])
  client.applyRunStates([record("a", "done"), record("b", "idle")])
  expect(order()).toEqual(["b", "a"])
  client.applyRunStates([record("b", "idle", ""), record("a", "done")])
  expect(order()).toEqual(["a"])
  client.applyRunStates([])
  expect(order()).toEqual([])
})

test("only locally owned reusable drafts are admitted", () => {
  const { client, order } = setup()
  client.store.setState({ drafts: { mine: true, other: true }, draftSessions: { mine: "main" } })
  client.applyRunStates(["mine", "other"].map(id => ({ ...record(id), reusableDraft: true })))
  expect(order()).toEqual(["mine"])
  client.store.setState({ draftSessions: {} })
  expect(order()).toEqual([])
})

test("activity rendering keeps the selected foreground out of Background and filters admitted titles", () => {
  const { client, sidebar } = setup()
  client.applyRunStates([record("history", "done")], "snapshot")
  client.applyRunStates([record("history", "done"), record("active", "running"), record("report", "idle")])
  function render(query: string, selectedId: string | null) {
    return renderToStaticMarkup(createElement(SessionListProvider, {
      client: sidebar, host: { t: key => key, i18n: { language: "en" } },
      children: createElement(ActivityList, { selectedId, query, onSelect: () => {} })
    }))
  }
  const html = render("", "active")
  expect(html).not.toContain('data-session-id="history"')
  const group = html.indexOf("sessionList.background")
  expect(group).toBeGreaterThan(0)
  expect(html.slice(0, group)).toContain('data-session-id="active"')
  expect(html.slice(group)).not.toContain('data-session-id="active"')
  expect(html.slice(group)).toContain('data-session-id="report"')
  expect(render("", null).split("sessionList.background").at(-1)).toContain('data-session-id="active"')
  const result = render(" REPORT ", "active")
  expect(result).toContain('data-session-id="report"')
  expect(result).not.toContain('data-session-id="active"')
})
