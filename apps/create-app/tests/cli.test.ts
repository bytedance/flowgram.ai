/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { expect, it, vi } from 'vitest';

vi.mock('../src/scaffold', () => ({
  assertProjectDestinationAvailable: vi
    .fn()
    .mockRejectedValue(new Error('Target directory already exists')),
  scaffoldProject: vi.fn(),
}));

it('sets a failing exit status when the selected destination already exists', async () => {
  const argv = process.argv;
  const exitCode = process.exitCode;
  const stdout = vi.spyOn(console, 'log').mockImplementation(() => {});
  const stderr = vi.spyOn(console, 'error').mockImplementation(() => {});
  process.argv = [process.execPath, 'create-app', 'free-layout'];

  try {
    await import('../src/index');
    expect(stderr).toHaveBeenCalledWith(
      'Error creating project:',
      expect.objectContaining({ message: 'Target directory already exists' })
    );
    expect(process.exitCode).toBe(1);
  } finally {
    process.argv = argv;
    process.exitCode = exitCode;
    stdout.mockRestore();
    stderr.mockRestore();
  }
});
