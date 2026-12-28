export type NavTab = 'scan' | 'map' | 'reward' | 'community' | 'manage';
export type ManageSubTab = 'account' | 'partner' | 'admin';

export type WasteCategory =
  | 'Nhựa'
  | 'Giấy'
  | 'Kim loại'
  | 'Thủy tinh'
  | 'Ghép nhiều lớp'
  | 'Điện tử'
  | 'Hữu cơ'
  | 'Không tái chế';

export interface MaterialItem {
  id: string;
  code: string;
  name: string;
  category: WasteCategory;
  recyclable: boolean;
  binLabel: string;
  pointsAward: number;
  steps: string[];
  warning?: string;
}

export interface CollectionPoint {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  openingHours: string;
  acceptedTypes: string[]; // material IDs
  partnerId: string;
  qrCode: string;
  kind: 'dropoff' | 'reward' | 'both';
  description?: string;
  status: 'active' | 'maintenance';
}

export interface PartnerItem {
  id: string;
  name: string;
  type: string;
  packageName: string;
  address: string;
  status: 'active' | 'trial' | 'paused';
  monthlyFeeMillion: number;
  redemptionCount?: number;
}

export interface VoucherItem {
  id: string;
  partnerId: string;
  partnerName: string;
  title: string;
  description?: string;
  category: 'coffee' | 'plant' | 'eco' | 'campus';
  pointsCost: number;
  quantity: number;
  expiryDate: string;
  imageUrl?: string;
  status: 'active' | 'paused';
}

export interface ScanResultPayload {
  materialId: string;
  detectedItem: string;
  confidence: number;
  recyclable: boolean;
  needsConfirmation: boolean;
  reasoning: string;
  quickPrepTips: string[];
  durationMs: number;
}

export interface ScanRecord {
  id: string;
  userId: string;
  predictedMaterialId: string;
  predictedName: string;
  confirmedMaterialId: string;
  confirmedName: string;
  confidence: number;
  recyclable: boolean;
  imageHash: string;
  verifiedAtDropOff: boolean;
  dropOffPointId?: string;
  pointsEarned: number;
  createdAtMs: number;
}

export interface PointTransaction {
  id: string;
  userId: string;
  type: 'earn' | 'redeem';
  points: number;
  source: string;
  refId?: string;
  createdAtMs: number;
}

export interface VoucherRedemption {
  id: string;
  userId: string;
  userName: string;
  voucherId: string;
  voucherTitle: string;
  partnerId: string;
  partnerName: string;
  pointsCost: number;
  redemptionCode: string;
  status: 'issued' | 'used';
  createdAtMs: number;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  orgUnit: string;
  points: number;
  totalVerified: number;
}

export interface GreenChallenge {
  id: string;
  title: string;
  orgUnit: string;
  description: string;
  currentScans: number;
  targetScans: number;
  rewardText: string;
  endDate: string;
}

export interface PointReport {
  id: string;
  pointId: string;
  pointName: string;
  reporterUid: string;
  reason: string;
  status: 'open' | 'resolved';
  createdAtMs: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  orgUnit: string;
  points: number;
  totalScans: number;
  totalVerified: number;
  dailyEarnCount: number;
  dailyEarnDate: string;
  photoShareConsent: boolean;
  role: 'user' | 'partner' | 'admin';
}
