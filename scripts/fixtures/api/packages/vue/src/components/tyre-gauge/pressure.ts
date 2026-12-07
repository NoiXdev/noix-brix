import { spoke } from 'spoke-lib';
import type { RimSize } from 'rim-lib';
export type { RimSize } from 'rim-lib';

export const pressure = (bar: number): number => spoke(bar);
