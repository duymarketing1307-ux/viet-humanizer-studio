import { analyzeText } from '../engine/analyzer';

export const SHOWCASE_BEFORE =
  'Trong bối cảnh thị trường bất động sản ngày càng phát triển mạnh mẽ, dự án sở hữu vị trí đắc địa với diện tích 12,5 ha không chỉ mang đến không gian sống đẳng cấp mà còn mở ra cơ hội đầu tư sinh lời vượt trội. Bên cạnh đó, mật độ xây dựng 28% đóng vai trò quan trọng trong việc nâng tầm trải nghiệm sống. Đáng chú ý, theo các chuyên gia, đây là lựa chọn hoàn hảo cho mọi khách hàng. Tóm lại, dự án hứa hẹn mang đến giá trị bền vững cho nhà đầu tư.';

export const SHOWCASE_AFTER =
  'Dự án có diện tích 12,5 ha. Với mật độ xây dựng 28%, phần đất đặt công trình chiếm khoảng 3,5 ha, còn lại khoảng 9 ha không xây dựng.';

function scored(text: string) {
  const audit = analyzeText(text);
  return { text, score: audit.humanScore, risk: audit.falseFlagRiskPct };
}

/** Scores come from the tool itself, so the homepage always shows what a visitor would get. */
export const SHOWCASE = { before: scored(SHOWCASE_BEFORE), after: scored(SHOWCASE_AFTER) };
