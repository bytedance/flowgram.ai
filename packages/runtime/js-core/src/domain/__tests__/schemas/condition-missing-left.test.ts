/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest';
import { ConditionOperator, IEngine, WorkflowStatus } from '@flowgram.ai/runtime-interface';

import { WorkflowRuntimeContainer } from '../../container';
import { branchSchema } from './branch';

const engine = WorkflowRuntimeContainer.instance.get<IEngine>(IEngine);

async function runCondition(
  type: string,
  value: unknown,
  operator: ConditionOperator,
  right: unknown
) {
  const schema = structuredClone(branchSchema);
  schema.globalVariable = {
    type: 'object',
    properties: {
      field: { type, default: value },
    },
  };
  const conditionNode = schema.nodes.find((node) => node.id === 'condition_0')!;
  conditionNode.data.conditions = [
    {
      key: 'if_1',
      value: {
        left: { type: 'ref', content: ['global', 'field'] },
        operator,
        right: { type: 'constant', content: right },
      },
    },
  ];

  const { context, processing } = engine.invoke({
    schema,
    inputs: { model_id: 1, prompt: 'hello' },
  });
  await processing;
  expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Succeeded);
  return context.snapshotCenter.exportAll().find((item) => item.nodeID === 'condition_0')?.branch;
}

describe('WorkflowRuntime comparisons with a missing left value', () => {
  it.each([
    ['number', ConditionOperator.LT, 5],
    ['number', ConditionOperator.LTE, 0],
    ['number', ConditionOperator.GTE, 0],
    ['integer', ConditionOperator.LT, 5],
    ['date-time', ConditionOperator.LT, '2025-01-01T00:00:00Z'],
    ['date-time', ConditionOperator.LTE, '1970-01-01T00:00:00Z'],
  ])('a missing %s does not match %s %s', async (type, operator, right) => {
    for (const value of [null, undefined]) {
      expect(await runCondition(type, value, operator, right)).toBe('else');
    }
  });

  it.each([
    ['number', ConditionOperator.LT, 5, 3],
    ['number', ConditionOperator.GTE, 0, 0],
    ['date-time', ConditionOperator.LT, '2025-01-01T00:00:00Z', '2024-06-01T00:00:00Z'],
  ])('a present %s still matches %s %s', async (type, operator, right, value) => {
    expect(await runCondition(type, value, operator, right)).toBe('if_1');
  });
});
