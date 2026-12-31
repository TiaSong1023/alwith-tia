#!/usr/bin/env bun
// Independence gate: nothing may depend on a maintainer's workspace or on private sources.
import { runIndependenceCheck } from "@alwith/module-desktop-shell/independence"
import { resolve } from "node:path"

runIndependenceCheck(resolve(import.meta.dirname, ".."), {
  // Only the paired SurfaceEmbed sources in the two registry packages are allowed.
  cargoPatches: {
    "tauri-runtime-cef": "../node_modules/@nyssance/tauri-runtime-cef/rust",
    cef: "../node_modules/@nyssance/cef-rs/rust/cef",
    "cef-dll-sys": "../node_modules/@nyssance/cef-rs/rust/sys"
  },
  caretPackages: ["@nyssance/tauri-runtime-cef", "@nyssance/cef-rs", "playwright", "playwright-core"]
})
