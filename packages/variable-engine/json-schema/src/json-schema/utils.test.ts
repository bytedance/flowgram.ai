/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest';

import { JsonSchemaUtils } from './utils';

describe('JsonSchemaUtils', () => {
  it('round-trips a map schema through additionalProperties', () => {
    const schema = {
      type: 'map',
      additionalProperties: { type: 'string' },
    } as const;

    const ast = JsonSchemaUtils.schemaToAST(schema as any);
    const restored = JsonSchemaUtils.astToSchema(ast as any);

    // schemaToAST reads the map value type from additionalProperties, so
    // astToSchema must write it back there; writing it to `items` (the
    // array field) loses the value type on the next schemaToAST pass.
    expect(restored).toEqual({
      type: 'map',
      additionalProperties: { type: 'string' },
    });
    expect(JsonSchemaUtils.schemaToAST(restored as any)).toEqual(ast);
  });

  it('round-trips an array schema through items', () => {
    const schema = { type: 'array', items: { type: 'number' } } as const;

    const ast = JsonSchemaUtils.schemaToAST(schema as any);

    expect(JsonSchemaUtils.astToSchema(ast as any)).toEqual({
      type: 'array',
      items: { type: 'number' },
    });
  });
});
