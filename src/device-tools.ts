import type { ApplicationTools } from "@alwith/module-chat/client"

// Use the runtime's application tool channel. The session ID comes from the caller, never the model.
export const deviceTools: Extract<ApplicationTools, Function> = async ({ cwd }) => {
  const { callDeviceTool, deviceToolDefinitions } = await import("@alwith/module-device/tauri")
  const definitions = await deviceToolDefinitions().catch(error => {
    console.error("Simulator tools unavailable", error)
    return []
  })
  return definitions.map(definition => ({
    ...definition,
    name: "device_" + definition.name,
    async execute(input, { sessionId, toolCallId, signal }) {
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Expected device arguments")
      const result = await callDeviceTool(definition.name, input as Record<string, unknown>, {
        sessionId, requestId: toolCallId, signal, projectPath: cwd
      })
      if (!result.isError && definition.name === "control" && "action" in input && input.action === "attach") {
        window.dispatchEvent(new CustomEvent("workspace:device-attached", { detail: sessionId }))
      }
      return { ...result }
    }
  }))
}
