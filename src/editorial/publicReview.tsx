import { createRoot } from 'react-dom/client';
import { PublicApproval } from './Approval';
import '../styles.css';
const root = createRoot(document.getElementById('root')!);
function showReview() {
  const token = location.hash.match(/^#review=([a-f0-9]{64})$/)?.[1];
  root.render(
    token ? (
      <PublicApproval key={token} token={token} />
    ) : (
      <main className="rv rv-public">
        <h1>Liên kết duyệt chưa hợp lệ</h1>
        <a href="/">Mở Viet Humanizer</a>
      </main>
    ),
  );
}
window.addEventListener('hashchange', showReview);
showReview();
