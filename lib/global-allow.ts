import { homedir } from "node:os";
import { join } from "node:path";
import { existsSync, readFileSync } from "node:fs";

/** Explicit environment setting takes precedence; otherwise use persistent agent config. */
export function isGlobalAllowEnabled(): boolean {
  if (process.env.PI_WEB_GLOBAL_ALLOW !== undefined) return process.env.PI_WEB_GLOBAL_ALLOW === "1";
  const file = join(homedir(), ".pi", "agent", "pi-web.json");
  try {
    if (!existsSync(file)) return false;
    return JSON.parse(readFileSync(file, "utf8")).globalAllow === true;
  } catch {
    return false;
  }
}
