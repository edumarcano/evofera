import { z } from 'zod';

const UNSUPPORTED_STRICT_KEYWORDS = new Set([
  'oneOf',
  'allOf',
  'not',
  'if',
  'then',
  'else',
  'dependentRequired',
  'dependentSchemas',
  'dependencies',
  'patternProperties',
  'unevaluatedProperties',
  'propertyNames',
  'prefixItems',
  'additionalItems',
  'contains',
  'minContains',
  'maxContains',
  'uniqueItems',
  'minProperties',
  'maxProperties',
  'const',
]);

export interface StrictJsonSchemaValidationResult {
  valid: boolean;
  errors: string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeTupleItems(node: Record<string, unknown>): Record<string, unknown> {
  const tupleElements = Array.isArray(node.prefixItems)
    ? node.prefixItems
    : Array.isArray(node.items)
      ? node.items
      : null;

  if (!tupleElements) {
    return node;
  }

  const normalizedElements = tupleElements.map((item) =>
    isPlainObject(item) ? transformNodeToStrict(item) : item
  );

  const uniqueBySerialized = new Map<string, unknown>();
  for (const el of normalizedElements) {
    const key = JSON.stringify(el);
    if (!uniqueBySerialized.has(key)) {
      uniqueBySerialized.set(key, el);
    }
  }
  const uniqueSchemas = Array.from(uniqueBySerialized.values());

  const out: Record<string, unknown> = { ...node };
  delete out.prefixItems;
  delete out.additionalItems;

  out.items =
    uniqueSchemas.length === 1
      ? uniqueSchemas[0]
      : { anyOf: uniqueSchemas };

  if (out.minItems === undefined) {
    out.minItems = normalizedElements.length;
  }
  if (out.maxItems === undefined) {
    out.maxItems = normalizedElements.length;
  }

  return out;
}

function transformNodeToStrict(node: Record<string, unknown>): Record<string, unknown> {
  let current: Record<string, unknown> = { ...node };

  if ('oneOf' in current && Array.isArray(current.oneOf)) {
    current.anyOf = current.oneOf;
    delete current.oneOf;
  }

  if ('const' in current) {
    current.enum = [current.const];
    delete current.const;
  }

  if (Array.isArray(current.prefixItems) || Array.isArray(current.items)) {
    current = normalizeTupleItems(current);
  }

  if (Array.isArray(current.anyOf)) {
    current.anyOf = current.anyOf.map((branch) =>
      isPlainObject(branch) ? transformNodeToStrict(branch) : branch
    );
  }

  if (isPlainObject(current.items)) {
    current.items = transformNodeToStrict(current.items);
  }

  const isObjectType =
    current.type === 'object' ||
    (Array.isArray(current.type) && current.type.includes('object')) ||
    isPlainObject(current.properties);

  if (isObjectType) {
    const rawProps = isPlainObject(current.properties) ? current.properties : {};
    const nextProps: Record<string, unknown> = {};
    for (const [key, propSchema] of Object.entries(rawProps)) {
      nextProps[key] = isPlainObject(propSchema)
        ? transformNodeToStrict(propSchema)
        : propSchema;
    }
    current.properties = nextProps;
    current.required = Object.keys(nextProps);
    current.additionalProperties = false;
  }

  for (const defsKey of ['$defs', 'definitions'] as const) {
    if (isPlainObject(current[defsKey])) {
      const rawDefs = current[defsKey] as Record<string, unknown>;
      const nextDefs: Record<string, unknown> = {};
      for (const [defName, defSchema] of Object.entries(rawDefs)) {
        nextDefs[defName] = isPlainObject(defSchema)
          ? transformNodeToStrict(defSchema)
          : defSchema;
      }
      current[defsKey] = nextDefs;
    }
  }

  return current;
}

function collectStrictSchemaErrors(
  node: unknown,
  nodePath: string,
  errors: string[]
): void {
  if (!isPlainObject(node)) {
    errors.push(`${nodePath}: expected schema object, received ${typeof node}.`);
    return;
  }

  for (const key of Object.keys(node)) {
    if (UNSUPPORTED_STRICT_KEYWORDS.has(key)) {
      errors.push(`${nodePath}: unsupported strict JSON Schema keyword "${key}".`);
    }
  }

  const isObjectNode =
    node.type === 'object' ||
    (Array.isArray(node.type) && node.type.includes('object')) ||
    node.properties !== undefined;

  if (isObjectNode) {
    if (node.additionalProperties !== false) {
      errors.push(`${nodePath}: object schema must set additionalProperties: false.`);
    }

    if (!isPlainObject(node.properties)) {
      errors.push(`${nodePath}: object schema must define a properties object.`);
    } else {
      const propKeys = Object.keys(node.properties);
      const required = Array.isArray(node.required) ? node.required : null;

      if (!required) {
        errors.push(`${nodePath}: object schema must define required[] matching all properties.`);
      } else {
        for (const propKey of propKeys) {
          if (!required.includes(propKey)) {
            errors.push(`${nodePath}: property "${propKey}" is missing from required[].`);
          }
        }
        for (const reqKey of required) {
          if (typeof reqKey !== 'string' || !(reqKey in node.properties)) {
            errors.push(`${nodePath}: required[] contains unknown property "${String(reqKey)}".`);
          }
        }
      }

      for (const [propKey, propSchema] of Object.entries(node.properties)) {
        collectStrictSchemaErrors(propSchema, `${nodePath}.${propKey}`, errors);
      }
    }
  }

  if (node.items !== undefined) {
    if (!isPlainObject(node.items)) {
      errors.push(`${nodePath}: array "items" must be a schema object.`);
    } else {
      collectStrictSchemaErrors(node.items, `${nodePath}[]`, errors);
    }
  }

  if (node.anyOf !== undefined) {
    if (!Array.isArray(node.anyOf) || node.anyOf.length === 0) {
      errors.push(`${nodePath}: "anyOf" must be a non-empty array.`);
    } else {
      node.anyOf.forEach((branch, index) => {
        collectStrictSchemaErrors(branch, `${nodePath}.anyOf[${index}]`, errors);
      });
    }
  }

  for (const defsKey of ['$defs', 'definitions'] as const) {
    const defs = node[defsKey];
    if (defs !== undefined) {
      if (!isPlainObject(defs)) {
        errors.push(`${nodePath}.${defsKey}: expected an object.`);
      } else {
        for (const [defName, defSchema] of Object.entries(defs)) {
          collectStrictSchemaErrors(defSchema, `${nodePath}.${defsKey}.${defName}`, errors);
        }
      }
    }
  }
}

/**
 * Recursively validates a JSON Schema against OpenAI Structured Outputs strict rules:
 * every object sets `additionalProperties: false`, every property key is in `required`,
 * and unsupported keywords (`oneOf`, `allOf`, `prefixItems`, `const`, etc.) are rejected.
 */
export function verifyStrictJsonSchema(
  jsonSchema: Record<string, unknown>
): StrictJsonSchemaValidationResult {
  const errors: string[] = [];
  collectStrictSchemaErrors(jsonSchema, '$', errors);
  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Converts a Zod schema into an OpenAI Structured Outputs strict JSON Schema
 * and verifies that the emitted schema satisfies all strict constraints.
 */
export function toStrictOpenAiJsonSchema(
  zodSchema: z.ZodType
): Record<string, unknown> {
  const raw = z.toJSONSchema(zodSchema) as Record<string, unknown>;
  const strict = transformNodeToStrict(raw);
  const validation = verifyStrictJsonSchema(strict);
  if (!validation.valid) {
    throw new Error(
      `Failed to convert Zod schema to strict OpenAI JSON Schema:\n${validation.errors.join('\n')}`
    );
  }
  return strict;
}
