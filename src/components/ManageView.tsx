import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  LogIn,
  LogOut,
  Plus,
  QrCode,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import {
  CollectionPoint,
  ManageSubTab,
  MaterialItem,
  PartnerItem,
  PointReport,
  ScanRecord,
  UserProfile,
  VoucherItem,
  VoucherRedemption,
} from '../types';
import { ORG_UNITS } from '../data/seedData';
import { PWAInstallButton } from './PWAWidgets';

interface ManageViewProps {
  subTab: ManageSubTab;
  onChangeSubTab: (tab: ManageSubTab) => void;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateProfilePrefs: (updates: { orgUnit?: string; photoShareConsent?: boolean }) => Promise<void>;
  scans: ScanRecord[];
  partners: PartnerItem[];
  points: CollectionPoint[];
  materials: MaterialItem[];
  vouchers: VoucherItem[];
  redemptions: VoucherRedemption[];
  reports: PointReport[];
  onVerifyVoucherCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  onAddCollectionPoint: (pt: Omit<CollectionPoint, 'id' | 'status'>) => Promise<{ ok: boolean; message: string }>;
  onAddVoucher: (v: Omit<VoucherItem, 'id' | 'status'>) => Promise<{ ok: boolean; message: string }>;
  onResolveReport: (reportId: string) => Promise<void>;
}

export const ManageView: React.FC<ManageViewProps> = ({
  subTab,
  onChangeSubTab,
  userProfile,
  isAdmin,
  isSignedIn,
  onSignIn,
  onSignOut,
  onUpdateProfilePrefs,
  scans,
  partners,
  points,
  materials,
  vouchers,
  redemptions,
  reports,
  onVerifyVoucherCode,
  onAddCollectionPoint,
  onAddVoucher,
  onResolveReport,
}) => {
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  // Admin add collection point state
  const [newPointName, setNewPointName] = useState('');
  const [newPointAddress, setNewPointAddress] = useState('');
  const [newPointHours, setNewPointHours] = useState('07:00 – 20:00 (Hằng ngày)');
  const [newPointQr, setNewPointQr] = useState('ECOSCAN-QNU-NEW');
  const [pointMsg, setPointMsg] = useState<string | null>(null);

  // Admin add voucher state
  const [newVoucherTitle, setNewVoucherTitle] = useState('');
  const [newVoucherPartner, setNewVoucherPartner] = useState(partners[0]?.id || 'moc-cafe-qn');
  const [newVoucherCost, setNewVoucherCost] = useState(80);
  const [newVoucherQty, setNewVoucherQty] = useState(30);
  const [voucherMsg, setVoucherMsg] = useState<string | null>(null);

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    const res = await onVerifyVoucherCode(verifyCode.trim().toUpperCase());
    setVerifyFeedback(res);
    if (res.ok) setVerifyCode('');
  };

  const handleCreatePoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPointName.trim() || !newPointAddress.trim()) return;
    const res = await onAddCollectionPoint({
      name: newPointName.trim(),
      address: newPointAddress.trim(),
      lat: 13.7586 + (Math.random() - 0.5) * 0.01,
      lng: 109.2185 + (Math.random() - 0.5) * 0.01,
      openingHours: newPointHours.trim(),
      acceptedTypes: ['nhua-pet', 'giay-carton', 'lon-kim-loai'],
      partnerId: partners[0]?.id || 'qnu-green-hub',
      qrCode: newPointQr.trim().toUpperCase() || `ECOSCAN-${Date.now().toString().slice(-4)}`,
      kind: 'dropoff',
      description: 'Điểm thu gom mới được thêm từ trang quản trị EcoScan.',
    });
    setPointMsg(res.message);
    if (res.ok) {
      setNewPointName('');
      setNewPointAddress('');
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVoucherTitle.trim()) return;
    const partnerObj = partners.find((p) => p.id === newVoucherPartner) || partners[0];
    const res = await onAddVoucher({
      partnerId: partnerObj.id,
      partnerName: partnerObj.name,
      title: newVoucherTitle.trim(),
      description: 'Ưu đãi mới được phát hành qua cổng quản trị EcoScan.',
      category: 'coffee',
      pointsCost: Number(newVoucherCost) || 80,
      quantity: Number(newVoucherQty) || 20,
      expiryDate: '31/12/2027',
      imageUrl: '/src/assets/images/voucher_coffee_cup_1798389977304.jpg',
    });
    setVoucherMsg(res.message);
    if (res.ok) {
      setNewVoucherTitle('');
    }
  };

  const openReports = reports.filter((r) => r.status === 'open');

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#133C2D]">Tài khoản, đối tác & quản trị</h1>
          <p className="mt-1 text-sm text-[#55635B]">
            Quản lý hồ sơ cá nhân, quyền riêng tư dữ liệu ảnh, xác thực mã đổi quà đối tác và vận hành hệ thống.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EEF3EC] rounded-xl self-start md:self-auto">
          {[
            { id: 'account', label: 'Tài khoản' },
            { id: 'partner', label: 'Cổng đối tác' },
            { id: 'admin', label: 'Quản trị' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeSubTab(tab.id as ManageSubTab)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                subTab === tab.id ? 'bg-white text-[#133C2D] shadow-xs' : 'text-[#55635B] hover:text-[#133C2D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ACCOUNT SUB-TAB */}
      {subTab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#133C2D] text-white flex items-center justify-center shrink-0">
                <User className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[#133C2D] truncate">
                  {userProfile ? userProfile.displayName : 'Khách dùng thử'}
                </h2>
                <p className="text-xs text-[#55635B] truncate">
                  {userProfile ? `${userProfile.email} · ${isAdmin ? 'Quản trị viên' : 'Thành viên'}` : 'Đăng nhập Google để đồng bộ điểm xanh đa thiết bị'}
                </p>
              </div>
            </div>

            {isSignedIn ? (
              <div className="space-y-4 pt-2 border-t border-[#EEF3EC]">
                <div>
                  <label className="block text-xs font-semibold text-[#133C2D] mb-1.5">
                    Đơn vị / Khoa tham gia bảng xếp hạng
                  </label>
                  <select
                    value={userProfile?.orgUnit || ORG_UNITS[0]}
                    onChange={(e) => void onUpdateProfilePrefs({ orgUnit: e.target.value })}
                    className="w-full rounded-xl border border-[#DDE4DA] bg-[#F7F9F6] px-3 py-2 text-sm text-[#18221D] focus:border-[#2E8B57] focus:outline-none"
                  >
                    {ORG_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start gap-3 cursor-pointer p-3.5 rounded-xl bg-[#F7F9F6] border border-[#DDE4DA]">
                  <input
                    type="checkbox"
                    checked={Boolean(userProfile?.photoShareConsent)}
                    onChange={(e) => void onUpdateProfilePrefs({ photoShareConsent: e.target.checked })}
                    className="mt-0.5 w-4 h-4 accent-[#2E8B57]"
                  />
                  <span className="text-xs text-[#18221D] leading-relaxed">
                    <strong>Đồng ý chia sẻ nhãn ảnh ẩn danh</strong> để cải thiện độ chính xác mô hình phân loại rác EcoScan. Dữ liệu vị trí (EXIF) luôn bị xóa tự động trước khi xử lý.
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <PWAInstallButton />
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#DDE4DA] px-4 py-2.5 text-sm font-medium text-[#55635B] hover:bg-[#EEF3EC] transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4" />
                    Đăng xuất
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 pt-2 border-t border-[#EEF3EC]">
                <p className="text-xs text-[#55635B] leading-relaxed">
                  Bạn vẫn có thể quét rác bằng AI và tra cứu bản đồ mà không cần đăng nhập. Đăng nhập bằng tài khoản Google để lưu lịch sử quét, ví điểm xanh và mã voucher trên đám mây.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#133C2D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1B4E3B] transition-colors whitespace-nowrap"
                  >
                    <LogIn className="w-4 h-4" />
                    Đăng nhập bằng Google
                  </button>
                  <PWAInstallButton />
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#133C2D]">Lịch sử quét & sửa nhãn</h2>
            {scans.length === 0 ? (
              <p className="text-sm text-[#55635B] py-6">
                Chưa có lượt quét nào. Hãy chuyển sang mục Quét rác để chụp ảnh đầu tiên.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[520px]">
                  <thead>
                    <tr className="border-b border-[#EEF3EC] text-xs font-semibold text-[#55635B]">
                      <th className="py-2.5 pr-4">Thời gian</th>
                      <th className="py-2.5 pr-4">Kết quả AI</th>
                      <th className="py-2.5 pr-4">Xác nhận</th>
                      <th className="py-2.5 text-right">Điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3EC] text-sm">
                    {scans.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-[#55635B]">
                          {new Date(s.createdAtMs).toLocaleDateString('vi-VN')}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#55635B]">
                          {s.predictedName} ({s.confidence}%)
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-[#18221D]">
                          {s.confirmedName}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-[#2E8B57]">
                          {s.pointsEarned > 0 ? `+${s.pointsEarned}` : '0'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PARTNER PORTAL SUB-TAB */}
      {subTab === 'partner' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#133C2D]">
                <QrCode className="w-5 h-5 text-[#2E8B57]" />
                <h2 className="text-lg font-bold">Xác thực mã đổi voucher</h2>
              </div>
              <p className="text-xs text-[#55635B]">
                Nhập mã trên điện thoại khách hàng (ví dụ: ECO-XXXXXX) để đánh dấu voucher đã sử dụng và ghi nhận hoa hồng đổi quà (5.000đ/lượt).
              </p>
              <form onSubmit={handleVerifySubmit} className="space-y-3">
                <input
                  type="text"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="ECO-XXXXXX"
                  className="w-full rounded-xl border border-[#DDE4DA] px-3.5 py-2.5 text-sm font-mono uppercase text-[#18221D] focus:border-[#2E8B57] focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#2E8B57] py-2.5 text-sm font-semibold text-white hover:bg-[#133C2D] transition-colors"
                >
                  Xác nhận đã đổi quà
                </button>
              </form>
              {verifyFeedback && (
                <div
                  className={`rounded-xl px-4 py-3 text-xs font-medium border flex items-center gap-2 ${
                    verifyFeedback.ok
                      ? 'bg-[#EEF3EC] text-[#133C2D] border-[#2E8B57]/30'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {verifyFeedback.ok && <CheckCircle2 className="w-4 h-4 text-[#2E8B57] shrink-0" />}
                  <span>{verifyFeedback.message}</span>
                </div>
              )}

              {redemptions.length > 0 && (
                <div className="pt-3 border-t border-[#EEF3EC] space-y-2">
                  <p className="text-xs font-semibold text-[#55635B]">Mã voucher gần nhất của bạn:</p>
                  {redemptions.slice(0, 3).map((r) => (
                    <div key={r.id} className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-[#133C2D]">{r.redemptionCode}</span>
                      <button
                        type="button"
                        onClick={() => setVerifyCode(r.redemptionCode)}
                        className="text-[#2E8B57] hover:underline font-medium"
                      >
                        Điền nhanh
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-white border border-[#DDE4DA] rounded-2xl overflow-x-auto">
              <div className="p-5 border-b border-[#EEF3EC] flex items-center gap-2">
                <Store className="w-5 h-5 text-[#133C2D]" />
                <h2 className="text-lg font-bold text-[#133C2D]">Mạng lưới đối tác địa phương</h2>
              </div>
              <table className="w-full text-left border-collapse min-w-[560px]">
                <thead>
                  <tr className="border-b border-[#EEF3EC] text-xs font-semibold text-[#55635B]">
                    <th className="py-3 px-5">Đối tác</th>
                    <th className="py-3 px-4">Gói hợp tác</th>
                    <th className="py-3 px-4 text-right">Lượt đổi</th>
                    <th className="py-3 px-5">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EC] text-sm">
                  {partners.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F7F9F6]">
                      <td className="py-3 px-5">
                        <div className="font-semibold text-[#133C2D]">{p.name}</div>
                        <div className="text-xs text-[#55635B]">{p.type}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#55635B]">{p.packageName}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#133C2D]">
                        {p.redemptionCount ?? 0}
                      </td>
                      <td className="py-3 px-5 text-xs font-medium">
                        {p.status === 'active' ? (
                          <span className="text-[#2E8B57]">Đang hoạt động</span>
                        ) : p.status === 'trial' ? (
                          <span className="text-amber-700">Dùng thử</span>
                        ) : (
                          <span className="text-[#55635B]">Tạm dừng</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN PORTAL SUB-TAB */}
      {subTab === 'admin' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#DDE4DA] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-[#2E8B57] shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-[#133C2D]">
                  {isAdmin ? 'Đang ở quyền Quản trị viên (đồng bộ Firestore)' : 'Chế độ xem vận hành cục bộ'}
                </h2>
                <p className="text-xs text-[#55635B]">
                  {materials.length} chất liệu · {points.length} điểm thu gom · {vouchers.length} voucher · {openReports.length} báo cáo chờ xử lý
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Add collection point */}
            <form
              onSubmit={handleCreatePoint}
              className="bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-4"
            >
              <h3 className="text-base font-bold text-[#133C2D] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#2E8B57]" />
                Thêm điểm thu gom mới
              </h3>
              <input
                type="text"
                required
                value={newPointName}
                onChange={(e) => setNewPointName(e.target.value)}
                placeholder="Tên điểm thu gom (VD: Trạm Xanh Thư viện QNU)"
                className="w-full rounded-xl border border-[#DDE4DA] px-3.5 py-2 text-sm focus:border-[#2E8B57] focus:outline-none"
              />
              <input
                type="text"
                required
                value={newPointAddress}
                onChange={(e) => setNewPointAddress(e.target.value)}
                placeholder="Địa chỉ tại Quy Nhơn"
                className="w-full rounded-xl border border-[#DDE4DA] px-3.5 py-2 text-sm focus:border-[#2E8B57] focus:outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={newPointHours}
                  onChange={(e) => setNewPointHours(e.target.value)}
                  placeholder="Giờ mở cửa"
                  className="rounded-xl border border-[#DDE4DA] px-3.5 py-2 text-sm focus:border-[#2E8B57] focus:outline-none"
                />
                <input
                  type="text"
                  value={newPointQr}
                  onChange={(e) => setNewPointQr(e.target.value)}
                  placeholder="Mã QR trạm"
                  className="rounded-xl border border-[#DDE4DA] px-3.5 py-2 text-sm font-mono uppercase focus:border-[#2E8B57] focus:outline-none"
                />
              </div>
              {pointMsg && <p className="text-xs text-[#2E8B57] font-medium">{pointMsg}</p>}
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#133C2D] text-white text-sm font-semibold hover:bg-[#1B4E3B]"
              >
                Lưu điểm thu gom
              </button>
            </form>

            {/* Add voucher */}
            <form
              onSubmit={handleCreateVoucher}
              className="bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-4"
            >
              <h3 className="text-base font-bold text-[#133C2D] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#2E8B57]" />
                Phát hành voucher mới
              </h3>
              <input
                type="text"
                required
                value={newVoucherTitle}
                onChange={(e) => setNewVoucherTitle(e.target.value)}
                placeholder="Tên ưu đãi (VD: Miễn phí 01 trà đào cam sả)"
                className="w-full rounded-xl border border-[#DDE4DA] px-3.5 py-2 text-sm focus:border-[#2E8B57] focus:outline-none"
              />
              <select
                value={newVoucherPartner}
                onChange={(e) => setNewVoucherPartner(e.target.value)}
                className="w-full rounded-xl border border-[#DDE4DA] bg-[#F7F9F6] px-3.5 py-2 text-sm focus:border-[#2E8B57] focus:outline-none"
              >
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#55635B] block mb-1">Điểm quy đổi</label>
                  <input
                    type="number"
                    min={10}
                    value={newVoucherCost}
                    onChange={(e) => setNewVoucherCost(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#DDE4DA] px-3.5 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#55635B] block mb-1">Số lượng</label>
                  <input
                    type="number"
                    min={1}
                    value={newVoucherQty}
                    onChange={(e) => setNewVoucherQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#DDE4DA] px-3.5 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>
              {voucherMsg && <p className="text-xs text-[#2E8B57] font-medium">{voucherMsg}</p>}
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#133C2D] text-white text-sm font-semibold hover:bg-[#1B4E3B]"
              >
                Phát hành voucher
              </button>
            </form>
          </div>

          {/* Open point accuracy reports */}
          <div className="bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#133C2D]">Báo cáo sai thông tin điểm thu gom</h3>
            {reports.length === 0 ? (
              <p className="text-xs text-[#55635B]">Chưa có báo cáo nào cần xử lý.</p>
            ) : (
              <div className="divide-y divide-[#EEF3EC]">
                {reports.map((rep) => (
                  <div key={rep.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-[#133C2D]">{rep.pointName}</div>
                      <div className="text-xs text-[#55635B]">{rep.reason}</div>
                    </div>
                    {rep.status === 'open' ? (
                      <button
                        type="button"
                        onClick={() => void onResolveReport(rep.id)}
                        className="px-3.5 py-1.5 rounded-lg border border-[#DDE4DA] text-xs font-semibold text-[#2E8B57] hover:bg-[#EEF3EC] whitespace-nowrap self-start sm:self-auto"
                      >
                        Đánh dấu đã xử lý
                      </button>
                    ) : (
                      <span className="text-xs text-[#55635B]">Đã xử lý</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Collection Points QR Preview Sheet */}
          <div className="bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#133C2D]">Mã QR dán tại điểm thu gom</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {points.map((pt) => (
                <div key={pt.id} className="rounded-xl border border-[#EEF3EC] bg-[#F7F9F6] p-4 flex items-center gap-3">
                  <div className="bg-white p-2 rounded-lg border border-[#DDE4DA] shrink-0">
                    <QRCodeSVG value={pt.qrCode} size={56} fgColor="#133C2D" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#133C2D] truncate">{pt.name}</div>
                    <div className="text-[11px] font-mono text-[#2E8B57] mt-0.5">{pt.qrCode}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
