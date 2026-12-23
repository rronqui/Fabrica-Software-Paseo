import path from 'node:path';
import { readSource } from './routing-config.mjs';
import { assignments, routingActions } from './routing-policy.mjs';
import { fields, id, parseRoutingJson } from './routing-schema.mjs';

export function readRoutingQuery(args) {
  if (args.length !== 4 || !routingActions.includes(args[0])) throw Error('ROUTING_QUERY_INVALID');
  try {
    if (!args[3] || /^[\\/]{2}/.test(args[3])) throw Error();
    const query = parseRoutingJson(readSource(path.resolve(args[3])));
    fields(query, {
      version: value => value === 1 || value === 2 && args[0] === 'simulate',
      ...(query.version === 2 && ['RED','GREEN'].includes(query.assignment) && {sliceId:id}),
      assignment: value => typeof value === 'string' && Object.hasOwn(assignments, value),
      dataClass: id,
    });
    return query;
  } catch {
    throw Error('ROUTING_QUERY_INVALID');
  }
}
