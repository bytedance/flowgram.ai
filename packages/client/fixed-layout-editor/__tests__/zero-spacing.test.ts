/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it } from 'vitest';
import {
  ConstantKeys,
  DEFAULT_SPACING,
  FlowDocument,
  FlowLayoutDefault,
  FlowNodeBaseType,
  FlowNodeTransformData,
  Playground,
  getDefaultSpacing,
} from '@flowgram.ai/editor';

import { type FixedLayoutProps } from '../src';
import { createContainer } from './create-container';

const containers: ReturnType<typeof createContainer>[] = [];

afterEach(() => {
  for (const container of containers.splice(0)) {
    container.get(Playground).dispose();
  }
});

function createDocument(layout: FlowLayoutDefault, props: FixedLayoutProps = {}) {
  const container = createContainer({
    defaultLayout: layout,
    allNodesDefaultExpanded: true,
    ...props,
  });
  containers.push(container);
  const flowDocument = container.get(FlowDocument);
  expect(flowDocument.layout.name).toBe(layout);
  return flowDocument;
}

const sequence = {
  nodes: [
    { id: 'a', type: 'noop', blocks: [] },
    { id: 'b', type: 'noop', blocks: [] },
  ],
};

const split = {
  nodes: [
    { id: 'start', type: 'start', blocks: [] },
    {
      id: 'split',
      type: 'dynamicSplit',
      blocks: [
        { id: 'branch_a', type: 'block', blocks: [{ id: 'inside_a', type: 'noop', blocks: [] }] },
        { id: 'branch_b', type: 'block', blocks: [{ id: 'inside_b', type: 'noop', blocks: [] }] },
      ],
    },
    { id: 'end', type: 'end', blocks: [] },
  ],
};

function updateLayout(flowDocument: FlowDocument) {
  flowDocument.layout.reload?.();
  flowDocument.layout.update();
}

function bounds(flowDocument: FlowDocument, id: string) {
  const node = flowDocument.getNode(id);
  expect(node).toBeDefined();
  return node!.getData(FlowNodeTransformData).bounds;
}

function sequenceGap(flowDocument: FlowDocument, layout: FlowLayoutDefault) {
  const a = bounds(flowDocument, 'a');
  const b = bounds(flowDocument, 'b');
  return layout === FlowLayoutDefault.VERTICAL_FIXED_LAYOUT ? b.top - a.bottom : b.left - a.right;
}

describe.each([FlowLayoutDefault.VERTICAL_FIXED_LAYOUT, FlowLayoutDefault.HORIZONTAL_FIXED_LAYOUT])(
  'zero spacing through the real fixed layout: %s',
  (layout) => {
    it.each([0, 37])('uses global node spacing %s in node positions', (spacing) => {
      const flowDocument = createDocument(layout, {
        constants: { [ConstantKeys.NODE_SPACING]: spacing },
      });
      expect(flowDocument.options.constants?.[ConstantKeys.NODE_SPACING]).toBe(spacing);
      flowDocument.fromJSON(structuredClone(sequence));
      updateLayout(flowDocument);
      expect(flowDocument.getNode('a')!.getData(FlowNodeTransformData).spacing).toBe(spacing);
      expect(sequenceGap(flowDocument, layout)).toBeCloseTo(spacing, 8);
    });

    it('preserves the ordinary node spacing default', () => {
      const flowDocument = createDocument(layout);
      flowDocument.fromJSON(structuredClone(sequence));
      updateLayout(flowDocument);
      expect(sequenceGap(flowDocument, layout)).toBeCloseTo(
        DEFAULT_SPACING[ConstantKeys.NODE_SPACING],
        8
      );
    });

    it.each([0, 17])('preserves registry spacing %s over global spacing', (spacing) => {
      const flowDocument = createDocument(layout, {
        constants: { [ConstantKeys.NODE_SPACING]: 73 },
        nodeRegistries: [{ type: 'noop', meta: { spacing } }],
      });
      flowDocument.fromJSON(structuredClone(sequence));
      updateLayout(flowDocument);
      expect(sequenceGap(flowDocument, layout)).toBeCloseTo(spacing, 8);
    });

    it.each([0, 37])('uses branch spacing %s in branch positions', (spacing) => {
      const flowDocument = createDocument(layout, {
        constants: { [ConstantKeys.BRANCH_SPACING]: spacing },
        getNodeDefaultRegistry(type) {
          return type === FlowNodeBaseType.INLINE_BLOCKS
            ? { type, meta: { minInlineBlockSpacing: 0 } }
            : { type };
        },
      });
      expect(flowDocument.options.constants?.[ConstantKeys.BRANCH_SPACING]).toBe(spacing);
      flowDocument.fromJSON(structuredClone(split));
      updateLayout(flowDocument);
      const a = flowDocument.getNode('branch_a')!;
      const b = flowDocument.getNode('branch_b')!;
      expect(a.parent).toBe(b.parent);
      expect(a.parent?.flowNodeType).toBe(FlowNodeBaseType.INLINE_BLOCKS);
      expect(a.parent!.getData(FlowNodeTransformData).minInlineBlockSpacing).toBe(0);
      expect(typeof a.parent!.getNodeRegistry().getChildDelta).toBe('function');
      const at = a.getData(FlowNodeTransformData);
      const bt = b.getData(FlowNodeTransformData);
      // The origin offset locates the leading edge of each branch's reserved layout span.
      const gap =
        layout === FlowLayoutDefault.VERTICAL_FIXED_LAYOUT
          ? bt.position.x + bt.originDeltaX - at.localBounds.right
          : bt.position.y + bt.originDeltaY - at.localBounds.bottom;
      expect(gap).toBeCloseTo(spacing, 8);
    });

    it.each([0, 17])('uses helper default %s through a registry layout callback', (fallback) => {
      const flowDocument = createDocument(layout, {
        nodeRegistries: [
          {
            type: 'noop',
            meta: {
              spacing: (transform) =>
                getDefaultSpacing(transform.entity, ConstantKeys.NODE_SPACING, fallback),
            },
          },
        ],
      });
      flowDocument.fromJSON(structuredClone(sequence));
      updateLayout(flowDocument);
      expect(sequenceGap(flowDocument, layout)).toBeCloseTo(fallback, 8);
    });

    it('preserves global precedence over a zero helper default', () => {
      const flowDocument = createDocument(layout, {
        constants: { [ConstantKeys.NODE_SPACING]: 73 },
        nodeRegistries: [
          {
            type: 'noop',
            meta: {
              spacing: (transform) =>
                getDefaultSpacing(transform.entity, ConstantKeys.NODE_SPACING, 0),
            },
          },
        ],
      });
      flowDocument.fromJSON(structuredClone(sequence));
      updateLayout(flowDocument);
      expect(sequenceGap(flowDocument, layout)).toBeCloseTo(73, 8);
    });
  }
);
