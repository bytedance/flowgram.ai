/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest';

import { JsonSchemaUtils } from '../utils';

describe('JsonSchemaUtils.astToSchema', () => {
  it('keeps falsy default values in a schema round trip', () => {
    const ast = JsonSchemaUtils.schemaToAST({
      type: 'object',
      properties: {
        count: { type: 'number', default: 0 },
        enabled: { type: 'boolean', default: false },
        name: { type: 'string', default: '' },
        ratio: { type: 'number', default: 1.5 },
        unset: { type: 'string' },
      },
    });

    const schema = JsonSchemaUtils.astToSchema(ast as any);

    expect(schema?.properties?.count.default).toBe(0);
    expect(schema?.properties?.enabled.default).toBe(false);
    expect(schema?.properties?.name.default).toBe('');
    expect(schema?.properties?.ratio.default).toBe(1.5);
    expect(schema?.properties?.unset.default).toBeUndefined();
  });
});
