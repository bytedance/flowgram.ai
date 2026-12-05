/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExecutionContext, HTTPBodyType } from '@flowgram.ai/runtime-interface';

import { HTTPExecutor } from './index';

function createContext(retryTimes: number): ExecutionContext {
  const node = {
    data: {
      api: { method: 'GET', url: 'https://example.com/document' },
      headers: [],
      headersValues: {},
      params: [],
      paramsValues: {},
      body: { bodyType: HTTPBodyType.None },
      timeout: { retryTimes, timeout: 5000 },
    },
  };
  return {
    node,
    runtime: {
      state: {
        parseTemplate: (value: string) => ({ value }),
        parseInputs: () => ({}),
      },
    },
    snapshot: { update: () => undefined },
  } as unknown as ExecutionContext;
}

describe('HTTPExecutor', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retries when the response body fails to download after headers arrive', async () => {
    const interrupted = new Response(
      new ReadableStream({
        start(controller) {
          controller.error(new TypeError('terminated'));
        },
      }),
      { status: 200 }
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(interrupted)
      .mockResolvedValueOnce(new Response('complete document', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await new HTTPExecutor().execute(createContext(1));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.outputs).toMatchObject({ statusCode: 200, body: 'complete document' });
  });
});
