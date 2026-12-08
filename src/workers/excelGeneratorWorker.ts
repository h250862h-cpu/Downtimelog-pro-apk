import { buildXlsxUint8Array, type WorkBook } from '../utils/xlsxWriter';

self.onmessage = (event: MessageEvent<{ id: number; wb: WorkBook }>) => {
  const { id, wb } = event.data;
  try {
    const bytes = buildXlsxUint8Array(wb);
    (self as unknown as Worker).postMessage({ id, ok: true, buffer: bytes.buffer }, [bytes.buffer]);
  } catch (err: any) {
    (self as unknown as Worker).postMessage({
      id,
      ok: false,
      error: err?.message || 'Background Excel worker failed',
    });
  }
};
