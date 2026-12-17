import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'

const reservationId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/

function outside(root, file) {
  const rel = relative(root, file)
  return isAbsolute(rel) || rel.startsWith('..' + sep)
}

// A descoberta é por destino, independente de instalação, checkout e ponta.
// O vínculo só localiza a política. Não substitui nenhuma prova de publicação.
export function readBinding(root, { host, repositoryId, branch }, configured) {
  const key = createHash('sha256').update(JSON.stringify([host, repositoryId, branch])).digest('hex')
  const home = homedir()
  if (!isAbsolute(home)) throw new Error('binding-location')
  const file = join(realpathSync(home), '.fabrica-f6-' + key + '.json')
  if (!outside(root, file) || configured === file) throw new Error('binding-location')
  let stat
  try { stat = lstatSync(file) } catch (error) {
    if (error.code === 'ENOENT') return { file, value: null }
    throw error
  }
  if (!stat.isFile() || stat.nlink !== 1) throw new Error('binding-file')
  const value = JSON.parse(readFileSync(file, 'utf8'))
  const { path, cleanup, acquisition } = value
  if (typeof path !== 'string' || !isAbsolute(path) || !outside(root, path) || path === file ||
      join(realpathSync(dirname(path)), basename(path)) !== path ||
      (configured != null && configured !== path)) throw new Error('binding-conflict')
  if (acquisition !== undefined) {
    const { id, op, pid, digest } = acquisition
    if (typeof id !== 'string' || !reservationId.test(id) || !['setup', 'upgrade', 'restore'].includes(op) ||
        !Number.isSafeInteger(pid) || pid <= 0 || typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest) ||
        !equal(value, { path, acquisition: { id, op, pid, digest } })) throw new Error('binding-acquisition')
  } else if (cleanup !== undefined) {
    const { id, digest } = cleanup
    if (typeof id !== 'string' || !reservationId.test(id) || typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest) ||
        !equal(value, { path, cleanup: { id, digest } })) throw new Error('binding-marker')
  } else if (!equal(value, { path })) throw new Error('binding-invalid')
  return { file, value }
}
