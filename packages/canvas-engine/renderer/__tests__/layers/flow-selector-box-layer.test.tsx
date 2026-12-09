/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi } from 'vitest';
import { Container, decorate, injectable, type interfaces } from 'inversify';
import {
  FlowDocument,
  FlowDocumentContainerModule,
  FlowDocumentContribution,
  FlowNodeRenderData,
  FlowNodeTransformData,
} from '@flowgram.ai/document';
import {
  createDefaultPlaygroundConfig,
  EntityManager,
  PlaygroundConfig,
  PlaygroundContainerModule,
  type PlaygroundDragEvent,
} from '@flowgram.ai/core';

import { FlowRendererRegistry } from '../../src/flow-renderer-registry';
import { FlowRendererContribution } from '../../src/flow-renderer-contribution';
import {
  FlowSelectorBoxLayer,
  FlowRendererContainerModule,
  FlowSelectConfigEntity,
} from '../../src';
import { flowJson } from '../../__mocks__/flow-json.mock';
import {
  createDocumentContainer as createSelectionContainer,
  FlowDocumentMockRegister,
} from '../../__mocks__/flow-document-container.mock';
import { FLOW_SELECTED_NODES } from '../../__mocks__/flow-selected-nodes.mock';

class FlowRenderMockRegister implements FlowRendererContribution {
  registerRenderer(registry: FlowRendererRegistry): void {
    registry.registerLayers(FlowSelectorBoxLayer);
  }
}

decorate(injectable(), FlowRenderMockRegister);

function createDocumentContainer(): interfaces.Container {
  const container = new Container();
  container.load(FlowDocumentContainerModule);
  container.bind(FlowDocumentContribution).to(FlowDocumentMockRegister);
  return container;
}

// box layer 单测
describe('flow-selector-box-layer', () => {
  // 渲染, FIXME 补充单测
  it('test ready', () => {
    const container = createDocumentContainer();
    container.load(FlowRendererContainerModule);
    container.load(PlaygroundContainerModule);
    container.bind(FlowRendererContribution).to(FlowRenderMockRegister);
    container.bind(PlaygroundConfig).toConstantValue(createDefaultPlaygroundConfig());
    container.bind(FlowSelectConfigEntity).toSelf().inSingletonScope();

    const document = container.get(FlowDocument);
    document.fromJSON(flowJson);
    const registry = container.get(FlowRendererRegistry);
    registry.init();
    registry.pipeline.renderer.layers.forEach(layer => {
      // layer.onReady();
      expect(layer.render?.()).toMatchSnapshot();
    });
  });

  it.each([false, true])('selects by box drag with parent selectable=%s', (selectable) => {
    const container = createSelectionContainer();
    const document = container.get(FlowDocument);
    const selection = container.get(EntityManager).getEntity(FlowSelectConfigEntity, true)!;
    document.fromJSON(FLOW_SELECTED_NODES);
    document.transformer.refresh();
    const child = document.getNode('createRecord_47e8fe1dfc3')!;
    const parent = document.getNode('exclusiveSplit_30baf8b1da0')!;
    child.originParent = parent;
    const transform = child.getData(FlowNodeTransformData)!;

    const layer = new FlowSelectorBoxLayer();
    Object.defineProperties(layer, {
      flowDocument: { value: document },
      selectConfigEntity: { value: selection },
      playgroundConfigEntity: {
        value: { finalScale: 1, getPosFromMouseEvent: () => ({ x: 0, y: 0 }) },
      },
      selectorBoxConfigEntity: { value: { setDragInfo() {}, toRectangle: () => transform.bounds } },
      updateSelectorBox: { value: () => {} },
    });
    const dragger = layer['selectboxDragger'];
    const event = new MouseEvent('mousemove') as PlaygroundDragEvent;

    vi.spyOn(parent, 'getNodeMeta').mockReturnValue({ ...parent.getNodeMeta(), selectable });
    vi.spyOn(document, 'getRenderDatas').mockReturnValue([transform]);
    try {
      dragger['onDragStartEmitter'].fire(event);
      dragger['onDragEmitter'].fire(event);
      const expectedNode = selectable ? parent : child;
      expect(selection.selectedNodes.map((node) => node.id)).toEqual([expectedNode.id]);
      // Render activation is inherited when the parent is selected.
      expect(Boolean(child.getData(FlowNodeRenderData)!.activated)).toBe(true);
      expect(Boolean(parent.getData(FlowNodeRenderData)!.activated)).toBe(selectable);
    } finally {
      vi.restoreAllMocks();
    }
  });
});
