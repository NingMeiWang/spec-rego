// L066-json-marshal-options: json.marshal_with_options matching OPA v1.23.0 encoding/json semantics.

import { operandError, operandOf } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { textOf } from '../core/text.js';
import {
  compareStrings,
  isArray,
  isBoolean,
  isObject,
  isSet,
  isString,
  typeName,
} from '../core/value.js';

const ESCAPE_MAP = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

function quoteJson(str) {
  return JSON.stringify(str).replace(/[<>&\u2028\u2029]/g, (ch) => ESCAPE_MAP[ch]);
}

function sortedObjectEntries(obj) {
  const byKey = new Map();
  for (const [k, v] of obj.entries()) {
    const keyStr = isString(k) ? k : encodeCompact(k);
    byKey.set(keyStr, v);
  }
  const pairs = [...byKey.entries()];
  pairs.sort((a, b) => compareStrings(a[0], b[0]));
  return pairs;
}

function encodeScalar(v) {
  if (isString(v)) return quoteJson(v);
  if (v === null || v === true || v === false) return String(v);
  return v.text;
}

function encodeCompact(v) {
  if (isArray(v) || isSet(v)) {
    const items = isSet(v) ? v.values() : v;
    return `[${items.map(encodeCompact).join(',')}]`;
  }
  if (isObject(v)) {
    const pairs = sortedObjectEntries(v);
    return `{${pairs.map(([k, x]) => `${quoteJson(k)}:${encodeCompact(x)}`).join(',')}}`;
  }
  return encodeScalar(v);
}

function encodePretty(v, prefix, indent, depth) {
  if (isArray(v) || isSet(v)) {
    const items = isSet(v) ? v.values() : v;
    if (items.length === 0) return '[]';
    const itemPad = `\n${prefix}${indent.repeat(depth + 1)}`;
    const endPad = `\n${prefix}${indent.repeat(depth)}`;
    return `[${items.map((el) => `${itemPad}${encodePretty(el, prefix, indent, depth + 1)}`).join(',')}${endPad}]`;
  }
  if (isObject(v)) {
    const pairs = sortedObjectEntries(v);
    if (pairs.length === 0) return '{}';
    const itemPad = `\n${prefix}${indent.repeat(depth + 1)}`;
    const endPad = `\n${prefix}${indent.repeat(depth)}`;
    const body = pairs
      .map(([k, x]) => `${itemPad}${quoteJson(k)}: ${encodePretty(x, prefix, indent, depth + 1)}`)
      .join(',');
    return `{${body}${endPad}}`;
  }
  return encodeScalar(v);
}

function parseOptions(name, rawOpts) {
  const opts = operandOf(name, 2, rawOpts, 'object');
  let indent = '\t';
  let prefix = '';
  let implicitPretty = false;
  let explicitPretty = false;
  let pretty = false;
  let idx = 0;

  for (const [k, val] of opts.entries()) {
    if (!isString(k)) {
      throw operandError(name, 2, `failed to stringify key ${textOf(k)} at index ${idx}: operand ${idx} must be string but got ${typeName(k)}`);
    }
    if (k === 'prefix') {
      if (!isString(val)) {
        throw operandError(name, 2, `key prefix failed cast to string: operand ${idx} must be string but got ${typeName(val)}`);
      }
      prefix = val;
      implicitPretty = true;
    } else if (k === 'indent') {
      if (!isString(val)) {
        throw operandError(name, 2, `key indent failed cast to string: operand ${idx} must be string but got ${typeName(val)}`);
      }
      indent = val;
      implicitPretty = true;
    } else if (k === 'pretty') {
      explicitPretty = true;
      if (!isBoolean(val)) {
        throw operandError(name, 2, 'key pretty failed cast to bool');
      }
      pretty = val;
    } else {
      throw operandError(name, 2, `object contained unknown key ${k}`);
    }
    idx += 1;
  }

  return { prefix, indent, shouldPretty: explicitPretty ? pretty : implicitPretty };
}

function marshalWithOptions(args, bctx) {
  const { prefix, indent, shouldPretty } = parseOptions(bctx.name, args[1]);
  if (!shouldPretty) return encodeCompact(args[0]);
  return `${prefix}${encodePretty(args[0], prefix, indent, 0)}`;
}

defineBuiltin('json.marshal_with_options', { fn: marshalWithOptions });
