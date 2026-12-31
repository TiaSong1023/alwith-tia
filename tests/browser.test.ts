import { expect, test } from "bun:test"
import { loadTabs, resolveAddress, saveTabs } from "@alwith/module-browser/core"
import { createWebAutomationTools } from "../src/features/web-automation/application-tools"

test("address bar supports loopback previews, web links and search, and rejects credentials and scripts", () => {
  const resolve = (text: string) => resolveAddress(text, undefined, { webOnly: "protocol", noCredentials: "credentials" })
  expect(resolve("localhost:31337")).toBe("http://localhost:31337/")
  expect(resolve("https://example.com/path")).toBe("https://example.com/path")
  expect(new URL(resolve("two words")).searchParams.get("q")).toBe("two words")
  expect(() => resolve("javascript:alert(1)")).toThrow("protocol")
  expect(() => resolve("https://name:password@example.com/")).toThrow("credentials")
})

test("only personal, non-private tabs are restored after restart", () => {
  const data = new Map<string, string>()
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, text: string) => { data.set(key, text) },
    removeItem: (key: string) => { data.delete(key) }
  }
  saveTabs([
    { title: "example", url: "https://example.com/", pinned: true, bound: false },
    { title: "omitted", url: "https://private.example/", bound: true }
  ], 1, storage)
  const saved = loadTabs(storage)
  expect(saved?.tabs).toHaveLength(1)
  expect(saved?.tabs[0]).toMatchObject({ url: "https://example.com/", pinned: true })
  expect(saved?.selected).toBe(0)
  expect([...data.values()].join("")).not.toContain("private.example")
})

test("browser actions are registered as application tools without starting an engine", () => {
  const tools = createWebAutomationTools().map(tool => tool.name)
  for (const name of ["browser_list", "browser_open", "browser_snapshot", "browser_release"]) expect(tools).toContain(name)
  expect(new Set(tools).size).toBe(tools.length)
})
