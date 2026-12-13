/** Display-only projection for the bundled human 4HHB C-alpha chart. */
export type DisplayPoint = [number, number, number];
export type DisplayTransform = { cy: number; sy: number; cp: number; sp: number; scale: number };
export type DisplayProjection = (points: readonly DisplayPoint[], transform: DisplayTransform) => DisplayPoint[];
const CAPACITY = 574;

export const projectDisplayJs: DisplayProjection = (points, { cy, sy, cp, sp, scale }) =>
  points.map(([x, y, z]) => {
    const yawZ = -x * sy + z * cy;
    return [110 + scale * (x * cy + z * sy), 92 - scale * (y * cp - yawZ * sp), y * sp + yawZ * cp];
  });

export function instantiateDisplayWasm(bytes: BufferSource): DisplayProjection | null {
  if (typeof WebAssembly === 'undefined') return null;
  try {
    const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes), {});
    const { memory, display_capacity: capacity, display_buffer: buffer, project_display: project } = exports;
    if (!(memory instanceof WebAssembly.Memory) || typeof capacity !== 'function'
      || typeof buffer !== 'function' || typeof project !== 'function' || capacity() !== CAPACITY) return null;
    const offset = buffer() >>> 0;
    if (!offset || offset % 8 || offset + CAPACITY * 24 > memory.buffer.byteLength) return null;
    return (points, transform) => {
      if (points.length === 0 || points.length > CAPACITY) return projectDisplayJs(points, transform);
      try {
        const values = new Float64Array(memory.buffer, offset, points.length * 3);
        points.forEach((point, index) => values.set(point, index * 3));
        const { cy, sy, cp, sp, scale } = transform;
        if (project(points.length, cy, sy, cp, sp, scale) !== points.length) return projectDisplayJs(points, transform);
        return points.map((_, i) => [values[i * 3], values[i * 3 + 1], values[i * 3 + 2]]);
      } catch {
        return projectDisplayJs(points, transform);
      }
    };
  } catch {
    return null;
  }
}

export async function loadDisplayWasm(url: string, signal: AbortSignal): Promise<DisplayProjection | null> {
  if (typeof WebAssembly === 'undefined') return null;
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    return instantiateDisplayWasm(await response.arrayBuffer());
  } catch {
    return null;
  }
}
