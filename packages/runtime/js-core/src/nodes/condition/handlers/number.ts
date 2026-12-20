/**
 * Copyright (c) 2025 Bytedance Ltd. and/or its affiliates
 * SPDX-License-Identifier: MIT
 */

import { isNil } from 'lodash-es';
import { ConditionOperator } from '@flowgram.ai/runtime-interface';

import { ConditionHandler } from '../type';

export const conditionNumberHandler: ConditionHandler = (condition) => {
  const { operator } = condition;
  const leftValue = condition.leftValue as number;
  // Switch case share scope, so we need to use if else here
  if (operator === ConditionOperator.EQ) {
    const rightValue = condition.rightValue as number;
    return leftValue === rightValue;
  }
  if (operator === ConditionOperator.NEQ) {
    const rightValue = condition.rightValue as number;
    return leftValue !== rightValue;
  }
  if (
    [
      ConditionOperator.GT,
      ConditionOperator.GTE,
      ConditionOperator.LT,
      ConditionOperator.LTE,
    ].includes(operator) &&
    (isNil(leftValue) || isNil(condition.rightValue))
  ) {
    // JS coerces null to 0, so a missing value would compare as zero
    return false;
  }
  if (operator === ConditionOperator.GT) {
    const rightValue = condition.rightValue as number;
    return leftValue > rightValue;
  }
  if (operator === ConditionOperator.GTE) {
    const rightValue = condition.rightValue as number;
    return leftValue >= rightValue;
  }
  if (operator === ConditionOperator.LT) {
    const rightValue = condition.rightValue as number;
    return leftValue < rightValue;
  }
  if (operator === ConditionOperator.LTE) {
    const rightValue = condition.rightValue as number;
    return leftValue <= rightValue;
  }
  if (operator === ConditionOperator.IN) {
    const rightValue = condition.rightValue as number[];
    return rightValue.includes(leftValue);
  }
  if (operator === ConditionOperator.NIN) {
    const rightValue = condition.rightValue as number[];
    return !rightValue.includes(leftValue);
  }
  if (operator === ConditionOperator.IS_EMPTY) {
    return isNil(leftValue);
  }
  if (operator === ConditionOperator.IS_NOT_EMPTY) {
    return !isNil(leftValue);
  }
  return false;
};
