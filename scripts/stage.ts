#!/usr/bin/env bun
import { stageChatEngine, stageEmojiData, stagePluginCatalogCapability } from "@alwith/module-chat/stage"
// Stages the minimal sidecar set Tauri bundles: alwith-runtime, bun, codex, codex-code-mode-host,
// plus the codex-acp-v2 adapter bundle and its engine manifest as resources. Everything comes from installed npm packages.
import { ensureIcons } from "@alwith/module-desktop-shell/build"
import { stageNativeModule } from "@alwith/module-desktop-shell/stage"
import { stageDeviceResources } from "@alwith/module-device/stage"
import { stageRuntime } from "@alwith/runtime/stage"
import { $ } from "bun"
import { chmodSync, copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { themeIds } from "../src/seasonal-theme"
import { stageBrowser } from "./stage-browser"

const root = resolve(import.meta.dirname, "..")
// A fresh project has no bundle icons yet; tauri::generate_context! needs them before the first build.
await ensureIcons(root)
const binaries = join(root, "src-tauri/binaries")
const resources = join(root, "src-tauri/resources")
// The native shell embeds these at compile time. Use the same SVGs as the settings previews.
for (const id of themeIds) {
  const output = join(resources, "theme-icons", id)
  await $`bun run tauri icon ${join(root, "assets/icons", id + ".svg")} -o ${output} --png 512`.quiet()
}
const licenses = join(resources, "licenses")
mkdirSync(binaries, { recursive: true })
mkdirSync(licenses, { recursive: true })
await stageBrowser(root)
for (const notice of ["ALwith-U-Apache-2.0.txt", "ALwith-U-NOTICE.txt"]) {
  copyFileSync(join(root, "LICENSES", notice), join(licenses, notice))
}

const TARGETS: Record<string, { bun: string; exe: string }> = {
  "aarch64-apple-darwin": { bun: "@oven/bun-darwin-aarch64", exe: "" },
  "x86_64-pc-windows-msvc": { bun: "@oven/bun-windows-x64-baseline", exe: ".exe" }
}
const host = (await $`rustc -vV`.text()).match(/^host: (.+)$/m)?.[1].trim()
const triple = process.argv[2] ?? process.env.TAURI_ENV_TARGET_TRIPLE ?? host
if (!triple || !TARGETS[triple]) throw new Error(`Unsupported target ${triple}; known: ${Object.keys(TARGETS)}`)
const target = TARGETS[triple]
const mac = triple.endsWith("apple-darwin")
const entitlements = join(root, "src-tauri/Entitlements.plist")

async function sign(path: string, withEntitlements = false) {
  if (!mac) return
  const identity = process.env.APPLE_SIGNING_IDENTITY
  const ent = withEntitlements ? ["--entitlements", entitlements] : []
  if (identity) await $`codesign --force --timestamp --options runtime ${ent} --sign ${identity} ${path}`.quiet()
  else await $`codesign --force ${ent} --sign - ${path}`.quiet()
  await $`codesign --verify --strict ${path}`.quiet()
}
function place(source: string, name: string, executable = true) {
  if (!existsSync(source)) throw new Error(`missing ${source}`)
  const destination = join(binaries, `${name}-${triple}${target.exe}`)
  copyFileSync(source, destination)
  if (executable && !target.exe) chmodSync(destination, 0o755)
  return destination
}

// 1. Runtime (checksum-verified by the package).
const runtime = stageRuntime(triple, join(binaries, `alwith-runtime-${triple}${target.exe}`), licenses)
await sign(runtime)
console.log(`alwith-runtime -> ${runtime}`)

// 2. Bun, runs the adapter.
const bun = place(join(root, "node_modules", target.bun, "bin", `bun${target.exe}`), "bun")
await sign(bun, true)
console.log(`bun -> ${bun}`)

// 3. The chat engine, whole from @alwith/module-chat: the ACP adapter, the Codex build it was generated
// against (with its sibling helpers) and engine.json, which says how the Runtime starts them.
const engine = stageChatEngine({ triple, adapter: join(resources, "adapter"), binaries, licenses })
for (const sidecar of engine.codex.sidecars) {
  // Match ALwith U: preserve the vendor-signed Codex executables byte-for-byte.
  if (mac) await $`codesign --verify --strict ${sidecar.path}`.quiet()
  console.log(`${sidecar.name} ${engine.codex.version} -> ${sidecar.path}`)
}
console.log(`codex-acp-v2 ${engine.adapter.version} -> ${engine.adapter.entry}`)
// The HTTP permission of the plugin catalog, which only the main window shows.
stagePluginCatalogCapability(join(root, "src-tauri/capabilities"), ["main"])

// 4. Emoji data for the 收藏 emoji picker, served from public/emojibase so the picker works offline.
const emojiDirectory = join(root, "public/emojibase")
stageEmojiData(emojiDirectory)
console.log(`emojibase -> ${emojiDirectory}`)

// 5. The precompiled module libraries from their installed @alwith/module-<module> packages, verified
// (identity, ABI, checksum) before copying: extension and fs for every app, auth with ALwith accounts.
// ALwith libraries take the application identity; licence files stay plain resources.
const nativeDirectory = join(resources, "native")
rmSync(nativeDirectory, { recursive: true, force: true })
for (const module of ["extension", "fs", "auth", "device"]) {
  for (const file of stageNativeModule(import.meta.url, module, triple, nativeDirectory, licenses)) {
    if (file.signing === "resign" && process.env.APPLE_SIGNING_IDENTITY) await sign(file.path)
  }
  console.log(`native ${module} -> ${nativeDirectory}`)
}
// The helper looks for the signed simulator guests next to its own executable.
stageDeviceResources(triple, nativeDirectory)
