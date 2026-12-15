/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { describe, expect, it, vi, beforeEach } from 'vitest';
import { IContainer, IEngine, WorkflowStatus } from '@flowgram.ai/runtime-interface';

import { snapshotsToVOData } from '../utils';
import { WorkflowRuntimeContainer } from '../../container';
import { TestSchemas } from '.';

const container: IContainer = WorkflowRuntimeContainer.instance;

// Mock global fetch function
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('WorkflowRuntime http schema', () => {
  beforeEach(() => {
    // Reset mock before each test
    mockFetch.mockReset();
  });

  it('should execute a workflow with HTTP request', async () => {
    // Mock successful HTTP response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Headers({
        'content-type': 'application/json',
      }),
      text: async () =>
        JSON.stringify({
          url: 'https://api.example.com/post',
          json: {},
          headers: {
            'Content-Type': 'application/json',
          },
        }),
    });

    const engine = container.get<IEngine>(IEngine);
    const { context, processing } = engine.invoke({
      schema: TestSchemas.httpSchema,
      inputs: {
        host: 'api.example.com',
        path: '/post',
      },
    });

    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Processing);
    const result = await processing;
    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Succeeded);

    // Verify the result structure
    expect(result).toHaveProperty('res');
    expect(result).toHaveProperty('code');
    expect(typeof result.res).toBe('string');
    expect(typeof result.code).toBe('number');
    expect(result.code).toBe(200);

    // Verify fetch was called with correct parameters
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.example.com/post',
      expect.objectContaining({
        method: 'POST',
        body: '{}',
        headers: expect.any(Object),
      })
    );

    const snapshots = snapshotsToVOData(context.snapshotCenter.exportAll());
    expect(snapshots).toHaveLength(3);

    // Verify start node snapshot
    expect(snapshots[0]).toMatchObject({
      nodeID: 'start_0',
      inputs: {},
      outputs: {
        host: 'api.example.com',
        path: '/post',
      },
      data: {},
    });

    // Verify http node snapshot
    expect(snapshots[1]).toMatchObject({
      nodeID: 'http_0',
      inputs: {
        method: 'POST',
        url: 'https://api.example.com/post',
        body: '{}',
        headers: {},
        params: {},
        timeout: 10000,
        retryTimes: 1,
      },
      data: {},
    });
    expect(snapshots[1].outputs).toHaveProperty('body');
    expect(snapshots[1].outputs).toHaveProperty('headers');
    expect(snapshots[1].outputs).toHaveProperty('statusCode');
    expect(snapshots[1].outputs.statusCode).toBe(200);

    // Verify end node snapshot
    expect(snapshots[2]).toMatchObject({
      nodeID: 'end_0',
      data: {},
    });
    expect(snapshots[2].inputs).toHaveProperty('res');
    expect(snapshots[2].inputs).toHaveProperty('code');
    expect(snapshots[2].outputs).toHaveProperty('res');
    expect(snapshots[2].outputs).toHaveProperty('code');
    expect(snapshots[2].outputs.code).toBe(200);

    const report = context.reporter.export();
    expect(report.workflowStatus.status).toBe(WorkflowStatus.Succeeded);
    expect(report.reports.start_0.status).toBe(WorkflowStatus.Succeeded);
    expect(report.reports.http_0.status).toBe(WorkflowStatus.Succeeded);
    expect(report.reports.end_0.status).toBe(WorkflowStatus.Succeeded);
  });

  it('should handle HTTP request with different inputs and status codes', async () => {
    // Mock HTTP response with 201 status
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      statusText: 'Created',
      headers: new Headers({
        'content-type': 'application/json',
      }),
      text: async () =>
        JSON.stringify({
          id: 101,
          title: 'foo',
          body: 'bar',
          userId: 1,
        }),
    });

    const engine = container.get<IEngine>(IEngine);
    const { context, processing } = engine.invoke({
      schema: TestSchemas.httpSchema,
      inputs: {
        host: 'api.test.com',
        path: '/posts',
      },
    });

    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Processing);
    const result = await processing;
    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Succeeded);

    // Verify the result structure
    expect(result).toHaveProperty('res');
    expect(result).toHaveProperty('code');
    expect(typeof result.res).toBe('string');
    expect(typeof result.code).toBe('number');
    expect(result.code).toBe(201);

    // Verify fetch was called with correct URL
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.test.com/posts',
      expect.objectContaining({
        method: 'POST',
      })
    );

    const report = context.reporter.export();
    expect(report.workflowStatus.status).toBe(WorkflowStatus.Succeeded);
    expect(report.reports.start_0.status).toBe(WorkflowStatus.Succeeded);
    expect(report.reports.http_0.status).toBe(WorkflowStatus.Succeeded);
    expect(report.reports.end_0.status).toBe(WorkflowStatus.Succeeded);
  });

  it('should handle HTTP request failure', async () => {
    // Mock HTTP error response
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      headers: new Headers(),
      text: async () => 'Not Found',
    });

    const engine = container.get<IEngine>(IEngine);
    const { context, processing } = engine.invoke({
      schema: TestSchemas.httpSchema,
      inputs: {
        host: 'api.mock.com',
        path: '/nonexistent',
      },
    });

    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Processing);
    const result = await processing;

    // The workflow should still succeed but with error status code
    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Succeeded);
    expect(result).toHaveProperty('res');
    expect(result).toHaveProperty('code');
    expect(result.code).toBe(404);

    // Verify fetch was called
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.mock.com/nonexistent',
      expect.objectContaining({
        method: 'POST',
      })
    );
  });

  it('should use a fresh timeout signal for each retry', async () => {
    mockFetch
      .mockImplementationOnce((_url: string, options: RequestInit) => {
        const signal = options.signal as AbortSignal;
        return new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        });
      })
      .mockImplementationOnce((_url: string, options: RequestInit) => {
        const signal = options.signal as AbortSignal;
        if (signal.aborted) {
          return Promise.reject(signal.reason);
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: 'OK',
          headers: new Headers(),
          text: async () => 'OK',
        });
      });

    const schema = structuredClone(TestSchemas.httpSchema);
    const httpNode = schema.nodes.find((node) => node.id === 'http_0');
    if (!httpNode) {
      throw new Error('HTTP test node not found');
    }
    httpNode.data.timeout = {
      timeout: 10,
      retryTimes: 1,
    };

    const engine = container.get<IEngine>(IEngine);
    const { processing } = engine.invoke({
      schema,
      inputs: {
        host: 'api.example.com',
        path: '/retry',
      },
    });

    await expect(processing).resolves.toMatchObject({ code: 200 });
    expect(mockFetch).toHaveBeenCalledTimes(2);

    const firstSignal = mockFetch.mock.calls[0][1].signal;
    const secondSignal = mockFetch.mock.calls[1][1].signal;
    expect(firstSignal).not.toBe(secondSignal);
    expect(secondSignal.aborted).toBe(false);
  });

  it('should retry when reading the response body fails', async () => {
    const brokenBody = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('partial lesson'));
        controller.error(new TypeError('Connection terminated during body download'));
      },
    });
    mockFetch
      .mockResolvedValueOnce(new Response(brokenBody, { status: 200 }))
      .mockResolvedValueOnce(
        new Response('Complete lesson', {
          status: 200,
          headers: { 'content-type': 'text/plain' },
        })
      );

    const engine = container.get<IEngine>(IEngine);
    const { context, processing } = engine.invoke({
      schema: structuredClone(TestSchemas.httpSchema),
      inputs: { host: 'api.example.com', path: '/lesson' },
    });

    const result = await processing;
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Succeeded);
    expect(result).toMatchObject({ res: 'Complete lesson', code: 200 });
  });

  it.each([0, 1])('should stop after body failures exhaust %s retries', async (retryTimes) => {
    mockFetch.mockImplementation(
      () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.error(new TypeError('Body download interrupted'));
            },
          }),
          { status: 200 }
        )
    );
    const schema = structuredClone(TestSchemas.httpSchema);
    const httpNode = schema.nodes.find((node) => node.id === 'http_0');
    if (!httpNode) {
      throw new Error('HTTP test node not found');
    }
    httpNode.data.timeout.retryTimes = retryTimes;
    const engine = container.get<IEngine>(IEngine);
    const { context, processing } = engine.invoke({
      schema,
      inputs: { host: 'api.example.com', path: '/lesson' },
    });
    await expect(processing).resolves.toEqual({});
    expect(mockFetch).toHaveBeenCalledTimes(retryTimes + 1);
    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Failed);
    const report = context.reporter.export();
    expect(report.reports.http_0.status).toBe(WorkflowStatus.Failed);
    expect(report.reports.end_0).toBeUndefined();
  });
  it('should handle network error', async () => {
    // Mock network error
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const engine = container.get<IEngine>(IEngine);
    const { context, processing } = engine.invoke({
      schema: TestSchemas.httpSchema,
      inputs: {
        host: 'api.invalid.test',
        path: '/test',
      },
    });

    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Processing);
    await processing;

    // The workflow should fail due to network error
    expect(context.statusCenter.workflow.status).toBe(WorkflowStatus.Failed);

    const report = context.reporter.export();
    expect(report.workflowStatus.status).toBe(WorkflowStatus.Failed);
    expect(report.reports.http_0.status).toBe(WorkflowStatus.Failed);
  });
});
