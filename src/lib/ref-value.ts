import type { RefObject } from 'react';
export function setRefValue<T>(ref: RefObject<T>, value: T): void { ref.current = value; }
