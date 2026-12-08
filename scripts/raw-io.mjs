import fs from 'node:fs/promises';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import path from 'node:path';

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);

export async function writeVotesArchive(dir, votes) {
  const json = JSON.stringify(votes);
  const gz = await gzip(json);
  await fs.writeFile(path.join(dir, 'votes.json.gz'), gz);
  try {
    await fs.unlink(path.join(dir, 'votes.json'));
  } catch {
    /* optional cleanup */
  }
}

export async function readVotesArchive(dir) {
  const gzPath = path.join(dir, 'votes.json.gz');
  const plainPath = path.join(dir, 'votes.json');
  try {
    const buf = await fs.readFile(gzPath);
    return JSON.parse((await gunzip(buf)).toString('utf8'));
  } catch {
    return JSON.parse(await fs.readFile(plainPath, 'utf8'));
  }
}

export async function votesArchivePresent(dir) {
  for (const name of ['votes.json.gz', 'votes.json']) {
    try {
      const st = await fs.stat(path.join(dir, name));
      if (st.size > 10_000) return true;
    } catch {
      /* continue */
    }
  }
  return false;
}