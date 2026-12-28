import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const RESOURCE_EXTENSIONS = ['.html', '.css'];

const RESOURCE_ENCODING = 'utf-8';

export function readComponentResources(dir: string, map = new Map<string, string>()): Map<string, string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      readComponentResources(fullPath, map);
    } else if (RESOURCE_EXTENSIONS.some(extension => entry.name.endsWith(extension))) {
      if (map.has(entry.name)) {
        throw new Error(`Two component resources are named '${entry.name}', so a templateUrl cannot say which one it means.`);
      }
      map.set(entry.name, readFileSync(fullPath, { encoding: RESOURCE_ENCODING }));
    }
  }
  return map;
}
