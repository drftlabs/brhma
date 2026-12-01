import { toBlocks } from '@/lib/policies';

export default function PolicyText({ body }) {
  return (
    <div className="s-policy">
      {toBlocks(body).map((b, i) => {
        if (b.type === 'h') return <h3 key={i}>{b.text}</h3>;
        if (b.type === 'ul') return <ul key={i}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>;
        return <p key={i}>{b.text}</p>;
      })}
    </div>
  );
}
