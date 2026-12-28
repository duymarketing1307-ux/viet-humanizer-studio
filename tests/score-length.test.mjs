import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

const b = await build({ entryPoints: ['src/engine/analyzer.ts'], bundle: true, format: 'esm', write: false });
const { analyzeText } = await import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64'));

const streets = ['Lê Lợi', 'Hàm Nghi', 'Nguyễn Huệ', 'Pasteur', 'Hai Bà Trưng', 'Võ Văn Tần', 'Lý Tự Trọng', 'Cách Mạng Tháng Tám'];
/** Distinct sections of the same quality, about 75 words each, with the same few slips in every seven sections. */
const article = (sections) =>
  Array.from({ length: sections }, (_, i) => {
    const street = streets[i % streets.length];
    const year = 1950 + i;
    return `## Quán số ${i + 1} trên đường ${street}

Năm ${year}, quán mở cửa tại số ${i + 3} đường ${street}. Chủ quán nấu nồi nước đầu tiên từ ${20 + i} kg xương bò, hầm suốt ${8 + (i % 5)} giờ rồi mới bán cho khách đi làm sớm quanh khu chợ cũ. ${i % 7 === 3 ? 'Chủ quán' : 'Ông'} bán ${i + 2} đồng một tô vào năm ${year + 9}. Đến năm ${year + 20}, con trai ông tiếp quản bếp, giữ nguyên ${3 + (i % 4)} loại gia vị (quế, hồi, thảo quả) và thêm ${2 + (i % 3)} bàn ngoài hiên.${i % 7 === 5 ? ' Khách quen vẫn quay lại rất đều. Bên cạnh đó, quán nhận giao tận nhà trong bán kính 3 km.' : ''}`;
  }).join('\n\n');
const words = (text) => text.split(/\s+/).length;

test('an article of the same quality scores about the same when it is ten times longer', () => {
  const short = article(7);
  const long = article(80);
  assert.ok(words(short) < 600 && words(long) > 6000);
  const a = analyzeText(short);
  const c = analyzeText(long);
  assert.ok(Math.abs(a.falseFlagRiskPct - c.falseFlagRiskPct) <= 12, `${a.falseFlagRiskPct}% and ${c.falseFlagRiskPct}%`);
  assert.ok(Math.abs(a.humanScore - c.humanScore) <= 8, `${a.humanScore} and ${c.humanScore}`);
});

test('a long article full of stock phrases still scores badly', () => {
  const slop =
    'Trong bối cảnh thị trường ngày càng phát triển mạnh mẽ, dự án sở hữu vị trí đắc địa không chỉ mang đến không gian sống đẳng cấp mà còn mở ra cơ hội đầu tư vượt trội. Bên cạnh đó, theo các chuyên gia, đây là lựa chọn hoàn hảo cho mọi khách hàng. Tóm lại, dự án hứa hẹn mang đến giá trị bền vững.';
  const long = analyzeText(Array(80).fill(slop).join('\n\n'));
  assert.ok(long.falseFlagRiskPct >= 70, `${long.falseFlagRiskPct}%`);
});

test('names that begin or end with an accented letter are checked against the original', () => {
  const source = 'Theo ghi chép, bà Đặng Thu Hà và ông Đỗ Kim Ngân cùng mở quán năm 1950 tại phố Hàng Đồng.';
  const { missingEntities } = analyzeText('Quán mở năm 1950 tại phố Hàng Đồng, do bà Đặng Thu Hà đứng tên.', source).comparison;
  assert.deepEqual(missingEntities, ['Đỗ Kim Ngân']);
});

test('missing facts are listed so that a writer can find them in the original', () => {
  const source = 'Sài Gòn Tiếp Thị cho biết quán bán 5.000 tô mỗi ngày.[12] Ngày 05/03/2019, ông Lê Văn Tám mở thêm 2 quán tại Hà Nội.';
  const lost = analyzeText('Ông Lê Văn Tám mở thêm 2 quán.', source).comparison;
  assert.deepEqual(lost.missingNumbers, ['5000', '5', '3', '2019']);
  assert.equal(lost.missingNumberContexts[0], '…cho biết quán bán 5.000 tô mỗi ngày. Ngày…');
  assert.equal(lost.missingNumberContexts.length, 2, 'one line for the whole date');
  assert.deepEqual(lost.missingEntities, ['Hà Nội', 'Sài Gòn Tiếp Thị']);

  const kept = analyzeText('Mỗi ngày quán bán 5,000 tô, theo Sài Gòn Tiếp Thị. Ông Lê Văn Tám mở 2 quán tại Hà Nội ngày 5/3/2019.', source);
  assert.equal(kept.comparison.factRetentionPct, 100);
});
