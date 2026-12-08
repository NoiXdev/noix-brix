/** The bead seat diameters the bench stocks rims for, in millimetres. */
export const WHEEL_SIZES = [559, 622] as const;

export type WheelSize = (typeof WHEEL_SIZES)[number];

/** A rim the bench can order. */
export interface RimOrder {
    size: WheelSize;
    count: number;
}

/** Whether a bead seat diameter is one the bench stocks rims for. */
export function isWheelSize(value: number): value is WheelSize {
    return (WHEEL_SIZES as readonly number[]).includes(value);
}
