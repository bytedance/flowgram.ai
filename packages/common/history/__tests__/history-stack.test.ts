/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it } from 'vitest';

import { HistoryStack } from '../src/history/history-stack';
import { UndoRedoChangeType } from '../src/history/types';

function createStack() {
  const stack = new HistoryStack();
  const service: any = {
    context: { uri: 'file:///mock' },
    operationService: {
      getOperationLabel: (op: any) => op.type,
      getOperationDescription: (op: any) => op.type,
    },
  };
  stack.add(service, {
    id: 'history-1',
    type: UndoRedoChangeType.PUSH,
    timestamp: Date.now(),
    operations: [
      { id: 'op-1', type: 'insert', value: 1 } as any,
      { id: 'op-2', type: 'insert', value: 2 } as any,
      { id: 'op-3', type: 'insert', value: 3 } as any,
    ],
  });
  return { stack, service };
}

describe('HistoryStack', () => {
  it('updateOperation replaces the operation with the matching id only', () => {
    const { stack, service } = createStack();

    stack.updateOperation(service, 'history-1', {
      id: 'op-2',
      type: 'update',
      value: 20,
    } as any);

    const operations = stack.items[0].operations;
    expect(operations.map((op) => op.id)).toEqual(['op-1', 'op-2', 'op-3']);
    expect(operations.map((op) => op.value)).toEqual([1, 20, 3]);
    expect(operations[1].type).toBe('update');
  });

  it('updateOperation with an unknown id leaves operations untouched', () => {
    const { stack, service } = createStack();

    stack.updateOperation(service, 'history-1', {
      id: 'op-missing',
      type: 'update',
      value: 99,
    } as any);

    const operations = stack.items[0].operations;
    expect(operations.map((op) => op.id)).toEqual(['op-1', 'op-2', 'op-3']);
    expect(operations.map((op) => op.value)).toEqual([1, 2, 3]);
  });
});
