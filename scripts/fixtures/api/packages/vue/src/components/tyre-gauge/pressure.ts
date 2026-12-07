import { spoke } from 'spoke-lib';
import type { RimSize } from 'rim-lib';
export type { RimSize } from 'rim-lib';

/** The pressure a tyre gauge reads for a given bar value. */
export const pressure = (bar: number): number => spoke(bar);
