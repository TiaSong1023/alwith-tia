# Your ALwith desktop app

Install Bun, Rust and your platform's native build tools (Xcode command line tools on macOS; Visual Studio C++ Build Tools and WebView2 on Windows), then install the locked dependencies:

```sh
bun install --frozen-lockfile
```

For the optional Fabric commands, install Python and Fabric:

```sh
uv tool install fabric
fab u      # Update Bun and Cargo dependencies within declared ranges; report newer releases
fab dev    # Run the desktop app with Hasgard enabled
fab check  # Check frontend and native compilation without starting a chat
fab build  # Build the desktop app and installer using local signing settings
```

`fab tauri` is an alias for `fab dev`; `fab u` is an alias for `fab upgrade`. Dependency updates change lockfiles and do not require a Git remote. Commands run from this project's directory and stop on failure. Tauri's hooks stage the published Runtime and build or serve the frontend. No maintainer checkout is required.

The template stages macOS Apple Silicon and Windows x64 binaries. Windows uses NSIS for local installer builds; the optional release workflow below currently covers macOS only.

Fabric is optional: `bun run app-config` followed by `bun run dev:tauri` or `bun run tauri build` uses the same workflow.

For local macOS previews, build an isolated app candidate with `bun run tauri build --bundles app --no-sign --no-binary-patching -- --locked`. Before replacing the installed preview, run `bash scripts/sign-local-macos.sh "/absolute/path/to/Alwith-tia.app"` from the project root. This uses the local Apple Development identity and checks continuity with the installed preview so macOS can remember folder permissions across builds. Keep release signing in CI.

Edit `alwith.app.json` to change your app's branding. Edit the generated pages directly to customize the interface.

## Embedded browser on macOS

Open **… → Browser** to show the browser beside the conversation or on a separate screen. The browser uses an app-specific Chromium profile and the macOS keychain. Private tabs and conversation-owned tabs are excluded from the saved tab list. The Windows host continues to use WebView2 and opens links externally.

Install CMake and Ninja alongside the Apple build tools. Run `bun install --frozen-lockfile` before Cargo so the paired SurfaceEmbed bindings are available. The first native build fetches the matching CEF SDK. When bundling separately, set `CEF_SURFACE_SDK` and `CEF_PATH` to that same SDK directory containing `archive.json` and the framework so the helper builds against the same API. Keep the Chromium framework, its five helper applications and the browser worker resources together. Use `scripts/sign-local-macos.sh` for local candidates.

## Application tests

Run `bun run test` for isolated application wiring tests, `bun run verify` for frontend gates, and `bun run verify:native` (also `fab check`) for staging, vendor signatures and native compilation. Tests are included in generated projects. See [testing and acceptance](docs/testing.md) for Hasgard scenarios, enabled-module checks and separately authorized live acceptance.
