export type PlanId = 'free' | 'trial' | 'pro' | 'premium' | 'agency';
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
  allowSurgicalFix: boolean;
  allowContentRefresh: boolean;
  allowWordPressPush: boolean;
  allowPublicReport: boolean;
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
      allowSurgicalFix: false,
      allowContentRefresh: false,
      allowWordPressPush: false,
      allowPublicReport: false,
    },
    highlights: [
      'Kiểm tra độ tự nhiên & độ tin cậy SEO không giới hạn',
      '3 lượt Viết lại tự nhiên / tháng (≤ 1.000 từ/bài)',
      '3 lượt Kiểm tra Đạo văn trực tuyến / tháng (≤ 1.000 từ)',
      'So sánh đạo văn trực tiếp với 1 bài mẫu đối thủ',
      '1 lượt dùng thử Phân tích Đối thủ Top Google / tháng',
      '1 Brand Voice cơ bản · Lưu 5 bài lịch sử gần nhất',
    ],
  },
  trial: {
    id: 'trial',
    name: 'Dùng thử Pro (7 ngày)',
    badge: 'Tặng ngay 0đ',
    tagline: 'Tặng cho tài khoản mới sau khi xác nhận email — mở khóa gần như trọn bộ tính năng Pro trong 7 ngày.',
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
      allowSurgicalFix: true,
      allowContentRefresh: true,
      allowWordPressPush: false,
      allowPublicReport: true,
    },
    highlights: [
      '15 lượt Viết lại tự nhiên chuẩn SEO trong 7 ngày (≤ 3.000 từ/bài, mỗi 1.500 từ tính 1 lượt)',
      '10 lượt Kiểm tra Đạo văn trực tuyến + Loại trừ URL',
      '5 lượt Phân tích Đối thủ Top 5 Google & Gợi ý Dàn ý',
      'Mở khóa tải lên .docx/.pdf & xuất báo cáo Word / PDF',
      '2 Brand Voice + Đồng bộ JSON · Không cần thẻ tín dụng',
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
      allowSurgicalFix: true,
      allowContentRefresh: true,
      allowWordPressPush: true,
      allowPublicReport: true,
    },
    highlights: [
      '60 lượt Viết lại tự nhiên & Tạo bài từ dàn ý / tháng (≤ 4.500 từ/bài, mỗi 1.500 từ tính 1 lượt)',
      '50 lượt Kiểm tra Đạo văn Web + Sửa câu đạo văn & mùi AI 1 chạm',
      '30 lượt Phân tích Đối thủ Top 5 Google & Làm mới bài cũ theo URL',
      'Xuất bản WordPress 1 chạm (Meta, Schema FAQ, Google Docs) + Báo cáo Word/PDF',
      '3 Brand Voice công ty + Link báo cáo duyệt bài chia sẻ công khai',
      'So sánh tới 10 bài đối thủ · Lưu 30 bài lịch sử',
    ],
  },
  premium: {
    id: 'premium',
    name: 'Premium (Đội nhóm SEO)',
    badge: 'Hiệu suất cao',
    tagline: 'Dành cho Phòng Marketing & Sàn BĐS sản xuất hàng trăm bài chuẩn E-E-A-T mỗi tháng.',
    monthlyPriceVnd: 349000,
    yearlyMonthlyEquivalentVnd: 279000,
    yearlyTotalVnd: 3348000,
    ctaLabel: 'Nâng cấp gói Premium',
    limits: {
      humanizeRunsPerMonth: 250,
      maxHumanizeWords: 4500,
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
      allowSurgicalFix: true,
      allowContentRefresh: true,
      allowWordPressPush: true,
      allowPublicReport: true,
    },
    highlights: [
      '250 lượt Viết lại tự nhiên & Tạo bài SEO / tháng (≤ 4.500 từ/bài, mỗi 1.500 từ tính 1 lượt)',
      '200 lượt Kiểm tra Đạo văn Web + Sửa riêng từng câu 1 chạm không giới hạn',
      '120 lượt Phân tích Đối thủ Top 5 & Làm mới bài cũ theo URL',
      '20 Brand Voice dự án + Đăng nháp WordPress 1 chạm + Tiện ích Chrome PenBot',
      'Link báo cáo duyệt bài chia sẻ công khai + Lưu 100 bài lịch sử',
      'So sánh tới 25 nguồn cùng lúc · Ưu tiên tốc độ xử lý cao',
    ],
  },
  agency: {
    id: 'agency',
    name: 'Agency (Doanh nghiệp)',
    badge: 'Toàn diện nhất',
    tagline: 'Gói chuyên dụng cho Agency SEO, Tòa soạn & Tập đoàn triển khai nội dung quy mô lớn.',
    monthlyPriceVnd: 699000,
    yearlyMonthlyEquivalentVnd: 559000,
    yearlyTotalVnd: 6708000,
    ctaLabel: 'Nâng cấp gói Agency',
    limits: {
      humanizeRunsPerMonth: 600,
      maxHumanizeWords: 4500,
      plagiarismWebRunsPerMonth: 500,
      maxPlagiarismWords: 12000,
      serpRunsPerMonth: 300,
      maxCompareSources: 40,
      maxBrandVoices: 50,
      maxHistoryItems: 300,
      allowUploadDocxPdf: true,
      allowExportDocxPdf: true,
      allowExcludeUrls: true,
      allowFetchUrl: true,
      allowBrandExport: true,
      allowSurgicalFix: true,
      allowContentRefresh: true,
      allowWordPressPush: true,
      allowPublicReport: true,
    },
    highlights: [
      '600 lượt Viết lại tự nhiên & Tạo bài SEO / tháng (≤ 4.500 từ/bài, mỗi 1.500 từ tính 1 lượt)',
      '500 lượt Kiểm tra Đạo văn Web + 300 lượt Phân tích Đối thủ & Content Refresh',
      '50 Brand Voice tách biệt cho từng khách hàng / dự án + Đồng bộ JSON',
      'Link báo cáo duyệt bài White-Label gắn thương hiệu Agency gửi khách duyệt ngay',
      'Đẩy bài WordPress 1 chạm + Gói Chrome Extension PenBot cho cả đội ngũ',
      'Ưu tiên xử lý cao nhất & hỗ trợ kỹ thuật trực tiếp 1-1',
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
  allowSurgicalFix: true,
  allowContentRefresh: true,
  allowWordPressPush: true,
  allowPublicReport: true,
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
  /** True until an email sign-up proves it owns the mailbox. */
  needsEmailVerification?: boolean;
  referralCode?: string;
  referralStats?: {
    invitedCount: number;
    bonusDaysEarned: number;
  };
}

export function formatVnd(amount: number): string {
  if (amount <= 0) return '0đ';
  return `${amount.toLocaleString('vi-VN')}đ`;
}
