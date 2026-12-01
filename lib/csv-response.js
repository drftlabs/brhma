const CHUNK = 64 * 1024;
/** A CSV download. It is sent in pieces so large exports are not cut off by the host's size limit. */
export function csvResponse(name, csv) {
  const bytes = new TextEncoder().encode('﻿' + csv); // the mark lets Excel show ₹ and Hindi correctly
  let at = 0;
  const body = new ReadableStream({ pull(c) { if (at >= bytes.length) { c.close(); return; } c.enqueue(bytes.slice(at, at + CHUNK)); at += CHUNK; } });
  return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' } });
}
