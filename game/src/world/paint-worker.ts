import { PAINT, type Surface } from './paint.ts';

self.onmessage = (e: MessageEvent<{ kind: Surface; size: number }>) => { const data = PAINT[e.data.kind](e.data.size); (self as unknown as Worker).postMessage(data, [data.buffer]); };
