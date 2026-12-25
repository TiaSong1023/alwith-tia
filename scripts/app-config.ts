import { fileURLToPath } from "node:url";
import { configureProject } from "@alwith/module-desktop-shell/build";

const root = fileURLToPath(new URL("..", import.meta.url));
const [flag, color, ...extra] = process.argv.slice(2);
if (flag !== undefined) {
  if (flag !== "--icon" || !color || !["green", "pink", "red"].includes(color) || extra.length) {
    throw new Error("Usage: bun run app-config --icon green|pink|red");
  }
  const icon = `assets/icons/${color}.svg`;
  if (!(await Bun.file(root + icon).exists())) throw new Error(`Missing icon: ${icon}`);
  const manifest = Bun.file(root + "alwith.app.json");
  const config = await manifest.json();
  config.icon = icon;
  await Bun.write(manifest, JSON.stringify(config, null, 2) + "\n");
}
await configureProject(root, { icons: flag === "--icon" });
