export type PlanId = 'free' | 'trial' | 'pro' | 'premium';
export type BillingCycle = 'monthly' | 'yearly';
export type UserRole = 'user' | 'admin';

export interface PlanLimits {
  humanizeRunsPerMonth: number;
  maxHumanizeWords: number;
  plagiarismWebRunsPerMonth: number;
  maxPlagiarismWords: number;
  serpRunsPerMonth: number;
  maxCompareSources: number;
  maxBrandVoices: number;
  maxHistoryItems: number;
  allowUploadDocxPdf: boolean;
  allowExportDocxPdf: boolean;
  allowExcludeUrls: boolean;
  allowFetchUrl: boolean;
  allowBrandExport: boolean;
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  badge: string;
  tagline: string;
  monthlyPriceVnd: number;
  yearlyMonthlyEquivalentVnd: number;
  yearlyTotalVnd: number;
  highlight?: boolean;
  ctaLabel: string;
  limits: PlanLimits;
  highlights: string[];
}

export const PLAN_CATALOG: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Miễn phí (Free)',
    badge: 'Khởi đầu',
    tagline: 'Trải nghiệm bộ đo 5 trục AI & E-E-A-T và kiểm tra cơ bản miễn phí mãi mãi.',
    monthlyPriceVnd: 0,
    yearlyMonthlyEquivalentVnd: 0,
    yearlyTotalVnd: 0,
    ctaLabel: 'Đang ở gói Miễn phí',
    limits: {
      humanizeRunsPerMonth: 3,
      maxHumanizeWords: 1000,
      plagiarismWebRunsPerMonth: 3,
      maxPlagiarismWords: 1000,
      serpRunsPerMonth: 1,
      maxCompareSources: 1,
      maxBrandVoices: 1,
      maxHistoryItems: 5,
      allowUploadDocxPdf: false,
      allowExportDocxPdf: false,
      allowExcludeUrls: false,
      allowFetchUrl: false,
      allowBrandExport: false,
    },
    highlights: [
      'Chấm điểm 5 trục AI & Google E-E-A-T cục bộ không giới hạn',
      '3 lượt Humanize 0% AI / tháng (≤ 1.000 từ/bài)',
      '3 lượt Check Đạo Văn Google Web / tháng (≤ 1.000 từ)',
      'So sánh đạo văn trực tiếp 1 nguồn đối thủ',
      '1 lượt dùng thử Phân tích Top Google & Query Fan-Out / tháng',
      '1 Brand Voice cơ bản · Lưu 5 bài lịch sử gần nhất',
    ],
  },
  trial: {
    id: 'trial',
    name: 'Dùng thử Pro (7 ngày)',
    badge: 'Tặng ngay 0đ',
    tagline: 'Tự động tặng khi đăng ký tài khoản mới — mở khóa gần như trọn bộ tính năng Pro trong 7 ngày.',
    monthlyPriceVnd: 0,
    yearlyMonthlyEquivalentVnd: 0,
    yearlyTotalVnd: 0,
    ctaLabel: 'Đang dùng thử 7 ngày',
    limits: {
      humanizeRunsPerMonth: 15,
      maxHumanizeWords: 3000,
      plagiarismWebRunsPerMonth: 10,
      maxPlagiarismWords: 3500,
      serpRunsPerMonth: 5,
      maxCompareSources: 5,
      maxBrandVoices: 2,
      maxHistoryItems: 15,
      allowUploadDocxPdf: true,
      allowExportDocxPdf: true,
      allowExcludeUrls: true,
      allowFetchUrl: true,
      allowBrandExport: true,
    },
    highlights: [
      '15 lượt Humanize 0% AI & AI Critic trong 7 ngày (≤ 3.000 từ/bài)',
      '10 lượt Check Đạo Văn Google Việt Nam DeepSearch™ + Exclude URLs',
      '5 lượt Phân tích Top 5 Google & Dàn ý Query Fan-Out',
      'Mở khóa tải lên .docx/.pdf & xuất Word / PDF Scorecard',
      '2 Brand Voices + Export/Import JSON · Không cần thẻ tín dụng',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro (SEOer / Cá nhân)',
    badge: 'Phổ biến nhất',
    tagline: 'Tối ưu cho chuyên viên Content SEO, Freelancer & Marketing BĐS viết bài lên Top hằng ngày.',
    monthlyPriceVnd: 149000,
    yearlyMonthlyEquivalentVnd: 119000,
    yearlyTotalVnd: 1428000,
    highlight: true,
    ctaLabel: 'Nâng cấp gói Pro',
    limits: {
      humanizeRunsPerMonth: 60,
      maxHumanizeWords: 4500,
      plagiarismWebRunsPerMonth: 50,
      maxPlagiarismWords: 6000,
      serpRunsPerMonth: 30,
      maxCompareSources: 10,
      maxBrandVoices: 3,
      maxHistoryItems: 30,
      allowUploadDocxPdf: true,
      allowExportDocxPdf: true,
      allowExcludeUrls: true,
      allowFetchUrl: true,
      allowBrandExport: true,
    },
    highlights: [
      '60 lượt Humanize 0% AI & AI Critic / tháng (~100.000 từ)',
      '50 lượt Check Đạo Văn Google Web DeepSearch™ + Fetch URL & Exclude URLs',
      '30 lượt Phân tích Đối thủ Top 5 Google & Query Fan-Out + Brief .docx',
      'Mở khóa đầy đủ tải lên .docx/.pdf & xuất Word / PDF Scorecard duyệt bài',
      '3 Brand Voices kèm từ cấm công ty + Export/Import JSON chia sẻ nhóm',
      'So sánh tới 10 bài đối thủ cùng lúc · Lưu 30 bài lịch sử',
    ],
  },
  premium: {
    id: 'premium',
    name: 'Premium (Team / Agency)',
    badge: 'Hiệu suất tối đa',
    tagline: 'Dành cho Phòng Marketing, Agency SEO & Sàn BĐS sản xuất hàng trăm bài chuẩn E-E-A-T mỗi tháng.',
    monthlyPriceVnd: 349000,
    yearlyMonthlyEquivalentVnd: 279000,
    yearlyTotalVnd: 3348000,
    ctaLabel: 'Nâng cấp gói Premium',
    limits: {
      humanizeRunsPerMonth: 250,
      maxHumanizeWords: 8000,
      plagiarismWebRunsPerMonth: 200,
      maxPlagiarismWords: 8000,
      serpRunsPerMonth: 120,
      maxCompareSources: 25,
      maxBrandVoices: 20,
      maxHistoryItems: 100,
      allowUploadDocxPdf: true,
      allowExportDocxPdf: true,
      allowExcludeUrls: true,
      allowFetchUrl: true,
      allowBrandExport: true,
    },
    highlights: [
      '250 lượt Humanize 0% AI / tháng (~400.000 từ, bài dài tới 8.000 từ)',
      '200 lượt Check Đạo Văn Google Web DeepSearch™ toàn diện',
      '120 lượt Phân tích Đối thủ Top 5 Google & Query Fan-Out / tháng',
      '20 Brand Voices cho nhiều dự án / khách hàng khác nhau + JSON Sync',
      'So sánh tới 25 nguồn cùng lúc · Lưu 100 bài lịch sử & ưu tiên hỗ trợ',
      'Hỗ trợ dùng kèm API Key riêng (BYOK) không giới hạn lượt',
    ],
  },
};

export const ADMIN_UNLIMITED_LIMITS: PlanLimits = {
  humanizeRunsPerMonth: 999999,
  maxHumanizeWords: 12000,
  plagiarismWebRunsPerMonth: 999999,
  maxPlagiarismWords: 12000,
  serpRunsPerMonth: 999999,
  maxCompareSources: 50,
  maxBrandVoices: 50,
  maxHistoryItems: 200,
  allowUploadDocxPdf: true,
  allowExportDocxPdf: true,
  allowExcludeUrls: true,
  allowFetchUrl: true,
  allowBrandExport: true,
};

export interface UsageSnapshot {
  monthKey: string;
  humanizeRuns: number;
  plagiarismWebRuns: number;
  serpRuns: number;
  wordsProcessed: number;
}

export interface AuthUserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  plan: PlanId;
  planLabel: string;
  planExpiresAt: string | null;
  daysLeft: number | null;
  trialJustExpired?: boolean;
  limits: PlanLimits;
  usage: UsageSnapshot;
}

export function formatVnd(amount: number): string {
  if (amount <= 0) return '0đ';
  return `${amount.toLocaleString('vi-VN')}đ`;
}
