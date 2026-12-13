import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export function packageFiles(root) {
  const {files}=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
  if (!Array.isArray(files) || !files.length || files.some(file=>typeof file!=='string' ||
      !/^[A-Za-z0-9._/-]+$/.test(file) || file.split('/').some(part=>!part || part.startsWith('.') ||
      part.endsWith('.') || part.toLowerCase()==='node_modules')) ||
      new Set(files.map(f=>f.toLowerCase())).size!==files.length) throw Error('Invalid distribution manifest');
  return [...files].sort();
}
