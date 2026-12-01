'use client';
import { useState } from 'react';
import { Input } from './ui';

export function SizesField({ value, set }) {
  const [text, setText] = useState(() => Object.entries(value || {}).map(([k, n]) => `${k}:${n}`).join(', '));
  return <Input label="Sizes and stock" help="Write size:stock, separated by commas. Example: 30:5, 32:8, 34:0" className="a-keepcase" value={text}
    onChange={(e) => { setText(e.target.value); set(Object.fromEntries(e.target.value.split(',').map((p) => p.split(':').map((x) => x.trim())).filter(([k]) => k).map(([k, n]) => [k, Number(n || 0)]))); }} />;
}

const STORY = [['element', 'Element (English)'], ['hindi', 'Element in Hindi (large watermark)'], ['pocket', 'Element colour (Buy now button, white text), e.g. #8774BF'], ['edition', 'Limited drop line (leave empty to hide). Only state a number that is true.'], ['no', 'Number in the drop (01)'], ['tagline', 'Tagline'], ['tagline2', 'Line under the price'], ['hindi_tagline', 'Hindi tagline'], ['slogan', 'Words on the pocket'], ['intro', 'Short line on the home page'], ['accent', 'Element colour (#hex)'], ['tint', 'Photo background colour (#hex)'], ['fabric', 'Fabric'], ['care', 'Wash and care']];

export function StoryField({ value, set }) {
  const content = value || {};
  const [json, setJson] = useState(() => JSON.stringify(content.zooms || [], null, 1));
  const [bad, setBad] = useState(false);
  const put = (k, v) => set({ ...content, [k]: v });
  return (
    <details className="a-story">
      <summary>Story and design details for the product page</summary>
      {STORY.map(([k, label]) => <Input key={k} label={label} value={content[k] || ''} onChange={(e) => put(k, e.target.value)} />)}
      <Input label="Two paragraphs for “The piece” (one per line)" as="textarea" rows={5} value={(content.piece || []).join('\n')} onChange={(e) => put('piece', e.target.value.split('\n'))} />
      <Input label="Gallery photo names, one per line, same order as the studio photos" as="textarea" rows={4} value={(content.gallery_labels || []).join('\n')} onChange={(e) => put('gallery_labels', e.target.value.split('\n'))} />
      <Input label="Zoom points (advanced)" as="textarea" rows={8} className="a-keepcase" value={json} help={bad ? 'Not saved: the brackets or quotes are broken.' : 'Each point: [title, across 0-1, down 0-1, zoom, text]'}
        onChange={(e) => {
          setJson(e.target.value);
          try {
            const z = JSON.parse(e.target.value);
            const ok = Array.isArray(z) && z.every((r) => Array.isArray(r) && typeof r[0] === 'string' && r.slice(1, 4).every((n) => typeof n === 'number'));
            setBad(!ok); if (ok) put('zooms', z);
          } catch { setBad(true); }
        }} />
    </details>
  );
}
