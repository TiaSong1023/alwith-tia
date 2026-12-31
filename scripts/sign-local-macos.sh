#!/bin/bash
# Sign only a local preview bundle and its Chromium helpers. Leave vendor tools intact.
set -euo pipefail
cd "$(dirname "$0")/.."
name=$(plutil -extract productName raw alwith.app.json)
id=$(plutil -extract identifier raw alwith.app.json)
app="${1:?Expected a local candidate .app path}"
installed="src-tauri/target/release/bundle/macos/$name.app"
if [[ "${app##*/}" != "$name.app" || "$app" -ef "$installed" ]] ||
   [[ "$(plutil -extract CFBundleIdentifier raw "$app/Contents/Info.plist")" != "$id" ]]; then
  echo "Expected a separate $name.app candidate with identifier $id" >&2
  exit 1
fi

# Never silently fall back to ad hoc signing. Its identity changes on every build.
identity=$(security find-identity -v -p codesigning | awk '/"Apple Development:/ {print $2}')
if [[ ! "$identity" =~ ^[[:xdigit:]]{40}$ ]]; then
  echo "Expected exactly one valid Apple Development identity in the local keychain" >&2
  exit 1
fi
bun run check:codex-signatures "$app"
frameworks="$app/Contents/Frameworks"
cef="$frameworks/Chromium Embedded Framework.framework"
if [[ -d "$cef" ]]; then
  for component in "$cef"/Libraries/*.dylib "$cef" "$frameworks"/alwith-tia\ Helper*.app; do
    codesign --force --sign "$identity" --timestamp=none "$component"
    codesign --verify --strict "$component"
  done
fi
codesign --force --sign "$identity" --timestamp=none --entitlements src-tauri/Entitlements.plist "$app"
codesign --verify --strict "$app"
bun run check:codex-signatures "$app"

# After the initial switch from ad hoc signing, require continuity with the
# installed build before allowing the candidate to replace it.
if [[ -d "$installed" ]]; then
  previous=$(codesign -d -r- "$installed" 2>&1 | sed -n 's/^designated => //p')
  if [[ -n "$previous" ]]; then
    codesign --verify --strict -R "=$previous" "$app"
  else
    codesign -dv "$installed" 2>&1 | grep -x 'Signature=adhoc' >/dev/null
  fi
fi
