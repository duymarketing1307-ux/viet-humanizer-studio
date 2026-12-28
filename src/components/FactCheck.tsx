import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { AuditComparison } from '../engine/analyzer';

const SHOWN = 12;

/** Numbers are compared as "12.5"; writers here expect "12,5". */
const asVietnamese = (n: string) => n.replace('.', ',');

function List({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  const rest = items.slice(SHOWN);
  return (
    <div className="fact-check-list">
      <strong>
        {label} ({items.length}):
      </strong>{' '}
      {items.slice(0, SHOWN).join(' · ')}
      {rest.length > 0 && (
        <details>
          <summary>Xem thêm {rest.length} mục</summary>
          {rest.join(' · ')}
        </details>
      )}
    </div>
  );
}

/** Tells the writer which details of the original the new article no longer has. */
export function FactCheck({ comparison }: { comparison: AuditComparison }) {
  const numbers = [...comparison.missingNumbers].sort((a, b) => parseFloat(a) - parseFloat(b)).map(asVietnamese);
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
        <AlertTriangle size={16} /> Cần kiểm tra trước khi đăng: bài mới giữ {asVietnamese(String(comparison.factRetentionPct))}% số
        liệu và tên riêng
      </div>
      <List label="Con số không thấy trong bài mới" items={numbers} />
      <List label="Tên riêng không thấy trong bài mới" items={names} />
      <div className="fact-check-note">Một số mục có thể vẫn còn trong bài nhưng được viết theo cách khác. Sửa xong, bấm “Kiểm tra nhanh” để cập nhật danh sách này.</div>
    </div>
  );
}
