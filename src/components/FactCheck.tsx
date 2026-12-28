import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { AuditComparison } from '../engine/analyzer';

const SHOWN = 8;

const Items = ({ items }: { items: string[] }) => (
  <ul>
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

function List({ label, count, items }: { label: string; count: number; items: string[] }) {
  if (!items.length) return null;
  const rest = items.slice(SHOWN);
  return (
    <div className="fact-check-list">
      <strong>
        {label} ({count}):
      </strong>
      <Items items={items.slice(0, SHOWN)} />
      {rest.length > 0 && (
        <details>
          <summary>Xem thêm {rest.length} mục</summary>
          <Items items={rest} />
        </details>
      )}
    </div>
  );
}

/** Tells the writer which details of the original the new article no longer has. */
export function FactCheck({ comparison }: { comparison: AuditComparison }) {
  const numbers = comparison.missingNumberContexts;
  const names = [...comparison.missingEntities].sort((a, b) => a.localeCompare(b, 'vi'));

  if (!numbers.length && !names.length) {
    return (
      <div className="fact-check fact-check-ok" role="status">
        <CheckCircle2 size={16} /> Mọi con số và tên riêng của bản gốc đều có trong bài mới.
      </div>
    );
  }
  return (
    <div className="fact-check" role="status">
      <div className="fact-check-title">
        <AlertTriangle size={16} /> Cần kiểm tra trước khi đăng: bài mới giữ {String(comparison.factRetentionPct).replace('.', ',')}% số
        liệu và tên riêng
      </div>
      <List label="Số liệu không thấy trong bài mới" count={comparison.missingNumbers.length} items={numbers} />
      <List label="Tên riêng không thấy trong bài mới" count={names.length} items={names} />
      <div className="fact-check-note">Một số mục có thể vẫn còn trong bài nhưng được viết theo cách khác. Sửa xong, bấm “Kiểm tra nhanh” để cập nhật danh sách này.</div>
    </div>
  );
}
