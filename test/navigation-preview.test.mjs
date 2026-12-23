import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { navigationPreview, rowsOf } from '../src/navigation-preview.ts';

const output = await readFile(new URL('./fixtures/grep-v1.xml', import.meta.url), 'utf8');
const receipt = { id: 'fixture', action: 'search', status: 'completed', exitCode: 0, truncated: false, interpretation: 'CLI evidence only' };

test('the first answer of an action carries its legend and the next ones only the rows', () => {
  const read = new Set();
  assert.equal(navigationPreview(receipt, output, read).output, output.slice(0, 6000));
  const next = navigationPreview(receipt, output, read);
  assert.deepEqual(next, { id: 'fixture', status: 'completed', exitCode: 0, output: output.slice(output.indexOf('-->') + 3) });
  assert.match(navigationPreview({ ...receipt, action: 'callers' }, output, read).output, /^<!--/);
});

test('a failed answer keeps its interpretation and does not count as a legend read', () => {
  const read = new Set();
  const failed = navigationPreview({ ...receipt, status: 'nonzero_exit', exitCode: 1 }, 'ripwire: symbol not found', read);
  assert.deepEqual(failed, { id: 'fixture', status: 'nonzero_exit', exitCode: 1, interpretation: 'CLI evidence only', output: 'ripwire: symbol not found' });
  assert.equal(read.size, 0);
});

test('comments inside quoted source stay, and a cut answer says where the original goes on', () => {
  const source = '<!-- legend --><f><![CDATA[<!-- ação do código -->]]></f><!-- more --><g/>';
  assert.equal(rowsOf(source).output, '<f><![CDATA[<!-- ação do código -->]]></f><g/>');
  const cut = rowsOf(source, 30);
  assert.equal(cut.output, '<f><![CDATA[<!-- ação do códig');
  assert.equal(cut.output + Buffer.from(source).subarray(cut.nextOffset).toString(), source.slice('<!-- legend -->'.length));
});
