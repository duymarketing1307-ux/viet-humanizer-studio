import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { unzipSync, strFromU8 } from 'fflate';

async function loadTsModule(entryPoint, external = []) {
  const bundle = await build({
    entryPoints: [entryPoint],
    bundle: true,
    platform: 'node',
    format: 'esm',
    external,
    plugins: [
      {
        name: 'stub-vite-url-and-browser-deps',
        setup(b) {
          b.onResolve({ filter: /\?url$/ }, (args) => ({ path: args.path, namespace: 'stub-url' }));
          b.onLoad({ filter: /.*/, namespace: 'stub-url' }, () => ({ contents: 'export default "";', loader: 'js' }));
          b.onResolve({ filter: /^(mammoth|pdfjs-dist|lucide-react|react|react\/jsx-runtime)$/ }, (args) => ({
            path: args.path,
            namespace: 'stub-empty',
          }));
          b.onLoad({ filter: /.*/, namespace: 'stub-empty' }, () => ({
            contents: 'export default {}; export const AlertCircle=()=>null; export const CheckCircle2=()=>null; export const Info=()=>null; export const X=()=>null; export const XCircle=()=>null; export const jsx=()=>null; export const jsxs=()=>null;',
            loader: 'js',
          }));
        },
      },
    ],
    write: false,
  });
  return import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
}

const rich = await loadTsModule('src/engine/richFormat.ts');
const docFiles = await loadTsModule('src/engine/docFiles.ts');
const analyzer = await loadTsModule('src/engine/analyzer.ts');
const toastMod = await loadTsModule('src/components/ToastNotice.tsx');

const SAMPLE_RICH = `# Đánh giá chi tiết Vinhomes Kỳ Hòa 2027: Pháp lý, Vị trí 8,2 ha và Tiềm năng đầu tư dài hạn tại trung tâm Quận 10

Khu đất 238 đường 3 Tháng 2, phường Hòa Hưng có diện tích khoảng 8,2 ha.

## Vị trí chiến lược & hạ tầng

### **Kết nối tuyến Metro số 2**

#### Lưu ý lưu lượng thực tế

H2: Lịch sử pháp lý dự án

- **Năm 2008:** Vốn đăng ký *930 triệu USD*.
- **Năm 2018:** Tham gia góp vốn 67,5% theo [nguồn công bố](https://example.com/cong-bo) và [link xấu](javascript:alert(1)).

1. Kiểm tra quy hoạch 1/500.
2. Đối chiếu hồ sơ pháp lý mới nhất.

| Năm | Quy mô | Ghi chú |
| --- | --- | --- |
| 2008 | 930 triệu USD | Cấp phép |
| 2018 | 67,5% vốn | Chuyển nhượng |

> Ghi chú thực địa: Thông tin chỉ mang tính tham khảo.`;

test('parseMarkdownBlocks preserves H1-H4, H2: label, lists, tables, blockquotes, links and strips unsafe URLs', () => {
  const blocks = rich.parseMarkdownBlocks(SAMPLE_RICH);
  const headings = blocks.filter((b) => b.type === 'heading');
  assert.deepEqual(
    headings.map((h) => [h.level, h.plainText]),
    [
      [1, 'Đánh giá chi tiết Vinhomes Kỳ Hòa 2027: Pháp lý, Vị trí 8,2 ha và Tiềm năng đầu tư dài hạn tại trung tâm Quận 10'],
      [2, 'Vị trí chiến lược & hạ tầng'],
      [3, 'Kết nối tuyến Metro số 2'],
      [4, 'Lưu ý lưu lượng thực tế'],
      [2, 'Lịch sử pháp lý dự án'],
    ]
  );
  assert.equal(blocks.filter((b) => b.type === 'bulletList').length, 1);
  assert.equal(blocks.filter((b) => b.type === 'orderedList').length, 1);
  assert.equal(blocks.filter((b) => b.type === 'table').length, 1);
  assert.equal(blocks.filter((b) => b.type === 'blockquote').length, 1);

  const html = rich.markdownToRichHtml(SAMPLE_RICH, { mode: 'document' });
  assert.ok(html.includes('<h1>Đánh giá chi tiết Vinhomes Kỳ Hòa 2027: Pháp lý, Vị trí 8,2 ha và Tiềm năng đầu tư dài hạn tại trung tâm Quận 10</h1>'));
  assert.ok(html.includes('<h2>Lịch sử pháp lý dự án</h2>'));
  assert.ok(html.includes('<h3>Kết nối tuyến Metro số 2</h3>'));
  assert.ok(html.includes('<h4>Lưu ý lưu lượng thực tế</h4>'));
  assert.ok(html.includes('<ol>'));
  assert.ok(html.includes('<table><thead><tr><th>Năm</th>'));
  assert.ok(html.includes('<blockquote>'));
  assert.ok(html.includes('<em>930 triệu USD</em>'));
  assert.ok(html.includes('href="https://example.com/cong-bo"'));
  assert.ok(!html.includes('javascript:alert'));

  // WordPress mode omits duplicate H1 while preserving H2-H4, lists, tables
  const wpHtml = rich.markdownToRichHtml(SAMPLE_RICH, { mode: 'wordpress' });
  assert.ok(!wpHtml.includes('<h1>'));
  assert.ok(wpHtml.includes('<h2>Vị trí chiến lược &amp; hạ tầng</h2>'));
  assert.ok(wpHtml.includes('<h4>Lưu ý lưu lượng thực tế</h4>'));
  assert.ok(wpHtml.includes('<table>'));
});

test('fallbackH1 inserts H1 only when missing and escapes HTML safely', () => {
  const htmlNoH1 = rich.markdownToRichHtml('Mở bài thực tế.\n\n## Mục 1', {
    mode: 'document',
    fallbackH1: 'Tiêu đề <script>alert(1)</script>',
  });
  assert.ok(htmlNoH1.startsWith('<h1>Tiêu đề &lt;script&gt;alert(1)&lt;/script&gt;</h1>'));

  // When H1 already exists, fallbackH1 must not overwrite or truncate it
  const htmlWithH1 = rich.markdownToRichHtml('# Tiêu đề đầy đủ rất dài vượt quá 75 ký tự để kiểm tra không bị cắt cụt tiêu đề H1\n\nNội dung.', {
    mode: 'document',
    fallbackH1: 'Tiêu đề bị cắt...',
  });
  assert.ok(htmlWithH1.includes('không bị cắt cụt tiêu đề H1</h1>'));
  assert.ok(!htmlWithH1.includes('Tiêu đề bị cắt...'));
});

test('buildArticleOnlyDocxBlob and buildReportDocxBlob emit true OOXML Heading1-4 with outlineLvl, tables, links and zero raw markdown', async () => {
  const pureBlob = await docFiles.buildArticleOnlyDocxBlob({
    title: 'Vinhomes Kỳ Hòa',
    articleText: SAMPLE_RICH,
  });
  const pureZip = unzipSync(new Uint8Array(await pureBlob.arrayBuffer()));
  const pureXml = strFromU8(pureZip['word/document.xml']);
  const pureStyles = strFromU8(pureZip['word/styles.xml']);

  assert.ok(pureXml.includes('<w:pStyle w:val="Heading1"/>'));
  assert.ok(pureXml.includes('<w:pStyle w:val="Heading2"/>'));
  assert.ok(pureXml.includes('<w:pStyle w:val="Heading3"/>'));
  assert.ok(pureXml.includes('<w:pStyle w:val="Heading4"/>'));
  assert.ok(pureXml.includes('<w:outlineLvl w:val="0"/>'));
  assert.ok(pureXml.includes('<w:outlineLvl w:val="1"/>'));
  assert.ok(pureXml.includes('<w:outlineLvl w:val="2"/>'));
  assert.ok(pureXml.includes('<w:outlineLvl w:val="3"/>'));
  assert.ok(pureStyles.includes('<w:outlineLvl w:val="0"/>'));
  assert.ok(pureStyles.includes('<w:outlineLvl w:val="1"/>'));
  assert.ok(pureXml.includes('<w:tbl>'));
  assert.ok(pureXml.includes('<w:hyperlink'));
  assert.ok(pureXml.includes('<w:numPr>'));

  const textRuns = [...pureXml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('\n');
  assert.ok(!textRuns.includes('#### '));
  assert.ok(!textRuns.includes('**Kết nối'));
  assert.ok(!textRuns.includes('*930 triệu USD*'));
  assert.ok(!textRuns.includes('[nguồn công bố]'));
  assert.ok(!textRuns.includes('| --- |'));
  assert.ok(!textRuns.includes('H2: Lịch sử'));
  assert.ok(textRuns.includes('Lịch sử pháp lý dự án'));

  // Scorecard + Article report must NOT pollute Heading1/Heading2 with wrapper banners,
  // and includeTitleAsH1IfMissing must inject Content Studio SEO title as Heading1.
  const audit = analyzer.analyzeText('Mở bài có 120 căn hộ tại quận 10.\n\n## Mục 2\n\nPhân tích giá bán 45 tỷ đồng.');
  const studioReportBlob = await docFiles.buildReportDocxBlob({
    title: 'Tiêu đề H1 Riêng Trong Content Studio',
    articleText: 'Mở bài có 120 căn hộ tại quận 10.\n\n## Mục 2\n\nPhân tích giá bán 45 tỷ đồng.',
    voiceName: 'Biên tập chuyên sâu',
    keywords: ['căn hộ'],
    afterAudit: audit,
    includeTitleAsH1IfMissing: true,
  });
  const repXml = strFromU8(unzipSync(new Uint8Array(await studioReportBlob.arrayBuffer()))['word/document.xml']);
  const h1Count = (repXml.match(/<w:pStyle w:val="Heading1"\/>/g) || []).length;
  const h2Count = (repXml.match(/<w:pStyle w:val="Heading2"\/>/g) || []).length;
  assert.equal(h1Count, 1, 'Only the real article H1 should have Heading1 style');
  assert.equal(h2Count, 1, 'Only the real article H2 should have Heading2 style');
  assert.ok(repXml.includes('Tiêu đề H1 Riêng Trong Content Studio'));
  assert.ok(!repXml.includes('v6.0'));
});

test('inferToastTone classifies success, error, warning, and info messages accurately', () => {
  assert.equal(toastMod.inferToastTone('Đã tạo & sao chép link báo cáo duyệt bài công khai!'), 'success');
  assert.equal(toastMod.inferToastTone('Không thể xuất file .docx lúc này.'), 'error');
  assert.equal(toastMod.inferToastTone('Đã xóa mục khỏi lịch sử.'), 'warning');
  assert.equal(toastMod.inferToastTone('Đã chuyển bài sang mục Viết lại tự nhiên!'), 'info');
});

test('summarizeMarkdownStructure, sanitizePastedPlainText, formatRichPasteNotice, and analyzer H1:/H2: parity', () => {
  const sum = rich.summarizeMarkdownStructure(SAMPLE_RICH);
  assert.equal(sum.h1, 1);
  assert.equal(sum.h2, 2);
  assert.equal(sum.h3, 1);
  assert.equal(sum.h4Plus, 1);
  assert.equal(sum.totalHeadings, 5);
  assert.equal(sum.lists, 2);
  assert.equal(sum.tables, 1);
  assert.equal(sum.blockquotes, 1);

  const sanitized = rich.sanitizePastedPlainText('Tiêu\u00a0đề\u200b thử\r\nDòng\ufeff 2');
  assert.equal(sanitized, 'Tiêu đề thử\nDòng 2');

  const notice = rich.formatRichPasteNotice({
    text: SAMPLE_RICH,
    preservedRich: true,
    summary: sum,
    hasInlineStyles: true,
  });
  assert.equal(notice, 'Đã giữ nguyên định dạng khi dán (1 H1 · 2 H2 · 1 H3 · 1 H4+ · 1 bảng)!');
  assert.equal(
    rich.formatRichPasteNotice({ text: 'plain', preservedRich: false, summary: rich.summarizeMarkdownStructure('plain'), hasInlineStyles: false }),
    null
  );

  // Analyzer must recognize both ATX (#/##) and explicit labeled headings (H1:/H2:)
  const labeledArticle = `H1: Thực trạng quy hoạch khu đất 238 đường 3 Tháng 2 Quận 10

Khu đất 6,64 ha tại số 238 đường 3 Tháng 2, phường 12 hiện chưa được UBND TP.HCM phê duyệt chủ đầu tư hay tên thương mại mới. Sở Xây dựng chưa cấp phép mở bán nhà hình thành trong tương lai.

H2: Vị trí thực tế và hạ tầng giao thông quanh khu đất 238 đường 3 Tháng 2

Khu đất tiếp giáp các trục Cao Thắng, Lê Hồng Phong và Cách Mạng Tháng Tám, cách Vạn Hạnh Mall chưa đầy 1 km. Lưu lượng xe tăng cao vào 7h30 và 17h30 hàng ngày.`;
  const rep = analyzer.analyzeText(labeledArticle);
  assert.equal(rep.seoAiSearch.h1Count, 1);
  assert.equal(rep.seoAiSearch.h2Count, 1);
});
