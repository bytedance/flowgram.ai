/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { afterAll, afterEach, describe, expect, test } from 'vitest';
import { injectable } from 'inversify';
import {
  type BaseType,
  type Scope,
  ScopeChain,
  VariableContainerModule,
  VariableEngine,
} from '@flowgram.ai/variable-core';
import { createPlaygroundContainer } from '@flowgram.ai/core';

import { JsonSchemaUtils } from './utils';
import { type IJsonSchema } from './types';

// These conversion tests use scopes without dependencies on other scopes.
@injectable()
class IndependentScopeChain extends ScopeChain {
  getDeps(): Scope[] {
    return [];
  }

  getCovers(): Scope[] {
    return [];
  }

  sortAll(): Scope[] {
    return this.variableEngine.getAllScopes();
  }
}

describe('JsonSchemaUtils map conversion', () => {
  const container = createPlaygroundContainer();
  container.load(VariableContainerModule);
  container.bind(ScopeChain).to(IndependentScopeChain).inSingletonScope();
  const variableEngine = container.get(VariableEngine);
  const scopes: Scope[] = [];
  let scopeId = 0;

  const createScope = () => {
    const scope = variableEngine.createScope(`map-schema-${scopeId++}`);
    scopes.push(scope);
    return scope;
  };

  afterEach(() => {
    scopes.splice(0).forEach((scope) => scope.dispose());
  });
  afterAll(() => variableEngine.dispose());

  const roundTrip = (schema: IJsonSchema): IJsonSchema => {
    const scope = createScope();
    const before = scope.setVar<BaseType>('before', JsonSchemaUtils.schemaToAST(schema)!);
    const converted = JsonSchemaUtils.astToSchema(before)!;
    const after = scope.setVar<BaseType>('after', JsonSchemaUtils.schemaToAST(converted)!);

    expect(after.isTypeEqual(before.toJSON()), JSON.stringify(converted)).toBe(true);
    return converted;
  };

  const cases: { name: string; schema: IJsonSchema }[] = [
    { name: 'map of strings', schema: { type: 'map', additionalProperties: { type: 'string' } } },
    { name: 'map of numbers', schema: { type: 'map', additionalProperties: { type: 'number' } } },
    { name: 'map of booleans', schema: { type: 'map', additionalProperties: { type: 'boolean' } } },
    {
      name: 'map of arrays',
      schema: { type: 'map', additionalProperties: { type: 'array', items: { type: 'string' } } },
    },
    {
      name: 'nested maps',
      schema: {
        type: 'map',
        additionalProperties: { type: 'map', additionalProperties: { type: 'string' } },
      },
    },
    {
      name: 'map in an object property',
      schema: {
        type: 'object',
        properties: { values: { type: 'map', additionalProperties: { type: 'number' } } },
      },
    },
    {
      name: 'map in array items',
      schema: { type: 'array', items: { type: 'map', additionalProperties: { type: 'string' } } },
    },
  ];

  test.each(cases)('preserves $name through an AST/schema roundtrip', ({ schema }) => {
    const converted = roundTrip(schema);
    expect(converted).toMatchObject(schema);
    if (schema.type === 'map') {
      expect(converted).not.toHaveProperty('items');
    }
  });

  test('keeps array item schemas in items', () => {
    const schema: IJsonSchema = { type: 'array', items: { type: 'string' } };
    const converted = roundTrip(schema);
    expect(converted).toMatchObject(schema);
    expect(converted).not.toHaveProperty('additionalProperties');
  });

  test('omits map value schemas when drilldown is disabled', () => {
    const scope = createScope();
    const type = scope.setVar<BaseType>(
      JsonSchemaUtils.schemaToAST({ type: 'map', additionalProperties: { type: 'string' } })!
    );
    const converted = JsonSchemaUtils.astToSchema(type, { drilldown: false });
    expect(converted?.type).toBe('map');
    expect(converted?.additionalProperties).toBeUndefined();
    expect(converted?.items).toBeUndefined();
  });

  test('omits map value schemas when drilldownMap is disabled', () => {
    const scope = createScope();
    const type = scope.setVar<BaseType>(
      JsonSchemaUtils.schemaToAST({ type: 'map', additionalProperties: { type: 'string' } })!
    );
    const converted = JsonSchemaUtils.astToSchema(type, { drilldownMap: false });
    expect(converted?.type).toBe('map');
    expect(converted?.additionalProperties).toBeUndefined();
    expect(converted?.items).toBeUndefined();
  });

  test('allows drilldownMap to override the general drilldown setting', () => {
    const scope = createScope();
    const schema: IJsonSchema = { type: 'map', additionalProperties: { type: 'string' } };
    const type = scope.setVar<BaseType>(JsonSchemaUtils.schemaToAST(schema)!);
    expect(
      JsonSchemaUtils.astToSchema(type, { drilldown: false, drilldownMap: true })
    ).toMatchObject(schema);
  });

  test('supports maps without a value schema', () => {
    const converted = roundTrip({ type: 'map' });
    expect(converted.type).toBe('map');
    expect(converted.additionalProperties).toBeUndefined();
    expect(converted.items).toBeUndefined();
  });
});
