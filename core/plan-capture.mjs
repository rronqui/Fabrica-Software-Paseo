import {
  closeSync, constants, fstatSync, mkdtempSync, openSync, readFileSync, readSync,
  realpathSync, rmdirSync, statSync, unlinkSync, writeSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { planClassifier } from './plan-diagnostics.mjs';

export const maxBytes = 1_048_576;
const chunkSize = 64 * 1024;

function classifyCapture(fd, expectedSize) {
  const classifier = planClassifier();
  const chunk = Buffer.alloc(chunkSize);
  let position = 0;
  for (;;) {
    const length = readSync(fd, chunk, 0, chunk.length, position);
    if (!length) break;
    classifier.scan(chunk, length);
    position += length;
  }
  if (BigInt(position) !== expectedSize) throw Error('Incomplete plan capture');
  return classifier.finish();
}

// Compare directory identities so target aliases cannot put the capture inside
// the target. A missing target still reaches the normal CLI validation order.
function captureParent(target) {
  const parent = realpathSync(tmpdir());
  const root = target === undefined ? undefined : statSync(target, { bigint: true, throwIfNoEntry: false });
  if (root?.isDirectory()) {
    for (let directory = parent; ; directory = path.dirname(directory)) {
      const stat = statSync(directory, { bigint: true });
      if (stat.dev === root.dev && stat.ino === root.ino) throw Error('Temporary area inside target');
      if (directory === path.dirname(directory)) break;
    }
  }
  return parent;
}

function copySource(fd, initial, chunk, consume) {
  let position = 0;
  for (;;) {
    const count = readSync(fd, chunk, 0, chunk.length, position);
    if (!count) break;
    if (position + count > initial.size) throw Error('Plan changed during capture');
    consume(chunk, count, position);
    position += count;
  }
  const final = fstatSync(fd, { bigint: true });
  if (BigInt(position) !== initial.size || final.size !== initial.size ||
      final.mtimeNs !== initial.mtimeNs || final.ctimeNs !== initial.ctimeNs) {
    throw Error('Plan changed during capture');
  }
}

// Select a diagnostic only after the capture and classification checks finish.
function largePlanDiagnostic({ routing, invalidAdapter }) {
  if (invalidAdapter) return { invalidAdapter: true };
  if (routing) return { oversizedRouting: true };
}

function diagnoseWithoutCapture(source, initial) {
  const classifier = planClassifier();
  copySource(source, initial, Buffer.alloc(chunkSize), classifier.scan);
  const diagnostic = largePlanDiagnostic(classifier.finish());
  if (diagnostic) return diagnostic;
  throw Error('Temporary area isolation unavailable');
}

function captureLarge(source, initial, target) {
  let parent;
  try { parent = captureParent(target); }
  catch { return diagnoseWithoutCapture(source, initial); }
  const directory = mkdtempSync(path.join(parent, 'fabrica-plan-'));
  const file = path.join(directory, 'plan');
  try {
    const capture = openSync(file, 'wx+', 0o600);
    try {
      copySource(source, initial, Buffer.alloc(chunkSize), (chunk, count, position) => {
        let offset = 0;
        while (offset < count) {
          const written = writeSync(capture, chunk, offset, count - offset, position + offset);
          if (!written) throw Error('Incomplete plan capture');
          offset += written;
        }
      });
      const diagnostic = largePlanDiagnostic(classifyCapture(capture, initial.size));
      if (diagnostic) return diagnostic;
      // Positional I/O leaves the capture descriptor at the start.
      return { bytes: readFileSync(capture), oversizedRouting: false };
    } finally {
      try { closeSync(capture); }
      finally { unlinkSync(file); }
    }
  } finally {
    rmdirSync(directory);
  }
}

export function readPlanBytes(file, target) {
  const source = openSync(file, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
  try {
    const initial = fstatSync(source, { bigint: true });
    if (!initial.isFile()) throw Error('Plan is not a regular file');
    if (initial.size > maxBytes) return captureLarge(source, initial, target);
    const bytes = Buffer.alloc(Number(initial.size));
    copySource(source, initial, Buffer.alloc(chunkSize), (chunk, count, position) => {
      chunk.copy(bytes, position, 0, count);
    });
    const classifier = planClassifier();
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      classifier.scan(bytes.subarray(offset, offset + chunkSize));
    }
    return { bytes, oversizedRouting: false, ...classifier.finish() };
  } finally {
    closeSync(source);
  }
}
