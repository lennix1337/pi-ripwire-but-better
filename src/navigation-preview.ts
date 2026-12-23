import { page } from './core.ts';

export const NAVIGATION_PAGE = 6000;
const LEGEND_OR_SOURCE = /(<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->)/;

/** The first `limit` characters of a CLI answer without its legends (comments outside CDATA), and the byte of the original where the rest starts. */
export function rowsOf(output: string, limit = NAVIGATION_PAGE) {
  let rows = '', at = 0;
  for (const part of output.split(LEGEND_OR_SOURCE)) {
    if (!part.startsWith('<!--')) {
      const room = limit - rows.length;
      if (part.length > room) {
        const cut = part.slice(0, room).replace(/[\ud800-\udbff]$/, '');
        return { output: rows + cut, nextOffset: Buffer.byteLength(output.slice(0, at + cut.length)) };
      }
      rows += part;
    }
    at += part.length;
  }
  return { output: rows, nextOffset: null };
}

type NavigationReceipt = { id: string; action: string; status: string; exitCode: number | null; truncated: boolean; interpretation: string; protocol?: unknown; transport?: string };

/**
 * What the model reads of a navigation answer. Ripwire explains its attributes again in every answer (2 to 4 KB); a session reads
 * each action's legend once, with its first answer, and only the rows after that. `project_evidence` keeps every original whole.
 */
export function navigationPreview(receipt: NavigationReceipt, original: string, legendsRead: Set<string>) {
  const { id, action, status, exitCode, truncated, interpretation, protocol, transport } = receipt;
  const { output, nextOffset } = legendsRead.has(action) ? rowsOf(original) : page(original, 0, NAVIGATION_PAGE);
  if (exitCode === 0) legendsRead.add(action);
  return { id, status, exitCode, ...(truncated && { truncated }), ...(exitCode !== 0 && { interpretation }), ...(transport && { transport, protocol }), output, ...(nextOffset !== null && { nextOffset }) };
}
