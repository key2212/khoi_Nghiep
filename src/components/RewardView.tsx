import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Gift, Sprout, X } from 'lucide-react';
import { PointTransaction, VoucherItem, VoucherRedemption } from '../types';

interface RewardViewProps {
  points: number;
  dailyEarnCount: number;
  dailyLimit: number;
  totalVerified: number;
  vouchers: VoucherItem[];
  redemptions: VoucherRedemption[];
  transactions: PointTransaction[];
  onRedeemVoucher: (voucher: VoucherItem) => Promise<{ ok: boolean; message: string; redemption?: VoucherRedemption }>;
}

const VoucherImage: React.FC<{ src?: string; alt: string; category: string }> = ({
  src,
  alt,
  category,
}) => {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#133C2D] to-[#2E8B57] flex flex-col items-center justify-center text-white/90 p-4 text-center">
        <Sprout className="w-8 h-8 mb-2 text-[#CFE4A9]" />
        <span className="text-xs font-medium">{category}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
};

export const RewardView: React.FC<RewardViewProps> = ({
  points,
  dailyEarnCount,
  dailyLimit,
  totalVerified,
  vouchers,
  redemptions,
  transactions,
  onRedeemVoucher,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [subTab, setSubTab] = useState<'catalog' | 'tickets' | 'history'>('catalog');
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [activeTicket, setActiveTicket] = useState<VoucherRedemption | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const visibleVouchers = vouchers.filter((v) => {
    if (v.status !== 'active') return false;
    if (categoryFilter === 'all') return true;
    return v.category === categoryFilter;
  });

  const handleRedeem = async (voucher: VoucherItem) => {
    setRedeemingId(voucher.id);
    setFeedback(null);
    try {
      const result = await onRedeemVoucher(voucher);
      setFeedback({ ok: result.ok, message: result.message });
      if (result.ok && result.redemption) {
        setActiveTicket(result.redemption);
      }
    } finally {
      setRedeemingId(null);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const categoryLabels: Record<string, string> = {
    all: 'Tất cả ưu đãi',
    coffee: 'Cà phê & đồ uống',
    plant: 'Cây xanh',
    eco: 'Đồ dùng xanh',
    campus: 'ĐH Quy Nhơn',
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-3xl font-bold text-[#133C2D]">Ví điểm xanh & đổi voucher</h1>
        <p className="text-sm text-[#55635B]">
          Quy đổi điểm tích lũy sau khi xác nhận tại điểm thu gom lấy cà phê, cây xanh và quà tặng từ đối tác địa phương.
        </p>
      </div>

      {/* Wallet KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-[#DDE4DA] rounded-2xl p-5 sm:p-6">
        <div className="space-y-1">
          <div className="text-xs text-[#55635B]">Điểm hiện có</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#2E8B57]">{points}</div>
        </div>
        <div className="space-y-1">
          <div className="text-xs text-[#55635B]">Lượt cộng hôm nay</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#133C2D]">
            {dailyEarnCount}/{dailyLimit}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-xs text-[#55635B]">Đã xác nhận tại trạm</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#133C2D]">
            {totalVerified}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-xs text-[#55635B]">Voucher đã đổi</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#133C2D]">
            {redemptions.length}
          </div>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DDE4DA] pb-3">
        <div className="flex items-center gap-1 p-1 bg-[#EEF3EC] rounded-xl">
          {[
            { id: 'catalog', label: 'Kho voucher' },
            { id: 'tickets', label: `Vé của tôi (${redemptions.length})` },
            { id: 'history', label: 'Lịch sử điểm' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as 'catalog' | 'tickets' | 'history')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                subTab === tab.id
                  ? 'bg-white text-[#133C2D] shadow-xs'
                  : 'text-[#55635B] hover:text-[#133C2D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {subTab === 'catalog' && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {Object.entries(categoryLabels).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCategoryFilter(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                  categoryFilter === id
                    ? 'bg-[#133C2D] text-white border-[#133C2D]'
                    : 'bg-white text-[#55635B] border-[#DDE4DA] hover:bg-[#EEF3EC]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium border ${
            feedback.ok
              ? 'bg-[#EEF3EC] text-[#133C2D] border-[#2E8B57]/30'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {subTab === 'catalog' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleVouchers.map((voucher) => {
            const canAfford = points >= voucher.pointsCost;
            const outOfStock = voucher.quantity <= 0;
            return (
              <article
                key={voucher.id}
                className="group bg-white border border-[#DDE4DA] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#EEF3EC]">
                    <VoucherImage
                      src={voucher.imageUrl}
                      alt={voucher.title}
                      category={categoryLabels[voucher.category] || 'Quà tặng xanh'}
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="text-xs text-[#55635B] flex flex-wrap items-center gap-1.5">
                      <span>{voucher.partnerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Còn {voucher.quantity}</span>
                      <span aria-hidden="true">·</span>
                      <span>HSD {voucher.expiryDate}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#133C2D] leading-snug">
                      {voucher.title}
                    </h3>
                    {voucher.description && (
                      <p className="text-xs text-[#55635B] leading-relaxed">
                        {voucher.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-[#EEF3EC] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-[#55635B]">Chi phí</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#2E8B57]">
                      {voucher.pointsCost} điểm
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={outOfStock || !canAfford || redeemingId === voucher.id}
                    onClick={() => void handleRedeem(voucher)}
                    className="px-4 py-2.5 rounded-xl bg-[#133C2D] text-white text-xs font-semibold hover:bg-[#1B4E3B] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                  >
                    {outOfStock
                      ? 'Hết lượt'
                      : redeemingId === voucher.id
                        ? 'Đang đổi...'
                        : canAfford
                          ? 'Đổi voucher'
                          : 'Chưa đủ điểm'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {subTab === 'tickets' && (
        <div className="space-y-4">
          {redemptions.length === 0 ? (
            <div className="bg-white border border-[#DDE4DA] rounded-2xl p-10 text-center space-y-2">
              <Gift className="w-8 h-8 text-[#55635B] mx-auto" />
              <p className="text-sm font-semibold text-[#133C2D]">Bạn chưa có mã đổi voucher nào</p>
              <p className="text-xs text-[#55635B]">
                Quét rác và xác nhận mã QR tại điểm thu gom để tích điểm đổi cà phê hoặc cây xanh.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {redemptions.map((ticket) => (
                <div
                  key={ticket.id}
                  onClick={() => setActiveTicket(ticket)}
                  className="cursor-pointer bg-white border border-[#DDE4DA] rounded-2xl p-5 flex items-center gap-4 hover:border-[#2E8B57] transition-colors"
                >
                  <div className="bg-[#F7F9F6] p-2 rounded-xl border border-[#DDE4DA] shrink-0">
                    <QRCodeSVG value={ticket.redemptionCode} size={68} fgColor="#133C2D" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs text-[#55635B] flex items-center gap-2">
                      <span>{ticket.partnerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className={ticket.status === 'used' ? 'text-[#55635B]' : 'text-[#2E8B57] font-semibold'}>
                        {ticket.status === 'used' ? 'Đã sử dụng' : 'Chưa sử dụng'}
                      </span>
                    </div>
                    <div className="text-base font-bold text-[#133C2D] truncate">
                      {ticket.voucherTitle}
                    </div>
                    <div className="text-xs font-mono font-semibold text-[#133C2D]">
                      {ticket.redemptionCode}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'history' && (
        <div className="bg-white border border-[#DDE4DA] rounded-2xl overflow-x-auto">
          {transactions.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#55635B]">
              Chưa có giao dịch điểm xanh nào.
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-[#EEF3EC] text-xs font-semibold text-[#55635B]">
                  <th className="py-3 px-5">Thời gian</th>
                  <th className="py-3 px-4">Nội dung giao dịch</th>
                  <th className="py-3 px-4">Loại</th>
                  <th className="py-3 px-5 text-right">Điểm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EC] text-sm">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#F7F9F6]">
                    <td className="py-3 px-5 font-mono tabular-nums text-xs text-[#55635B]">
                      {new Date(tx.createdAtMs).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-3 px-4 text-[#18221D] font-medium">{tx.source}</td>
                    <td className="py-3 px-4 text-xs text-[#55635B]">
                      {tx.type === 'earn' ? 'Cộng điểm' : 'Đổi quà'}
                    </td>
                    <td
                      className={`py-3 px-5 text-right font-mono tabular-nums font-bold ${
                        tx.type === 'earn' ? 'text-[#2E8B57]' : 'text-[#18221D]'
                      }`}
                    >
                      {tx.type === 'earn' ? `+${tx.points}` : `-${tx.points}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Active QR Voucher Ticket Modal */}
      {activeTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#DDE4DA] p-6 shadow-2xl text-center">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="p-1.5 rounded-lg text-[#55635B] hover:bg-[#EEF3EC]"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs font-medium text-[#2E8B57]">{activeTicket.partnerName}</p>
            <h3 className="mt-1 text-xl font-bold text-[#133C2D]">{activeTicket.voucherTitle}</h3>
            <div className="mt-5 inline-flex bg-[#F7F9F6] p-4 rounded-2xl border border-[#DDE4DA]">
              <QRCodeSVG value={activeTicket.redemptionCode} size={172} fgColor="#133C2D" />
            </div>
            <div className="mt-4 flex items-center justify-center gap-2">
              <span className="font-mono text-lg font-bold tracking-wider text-[#133C2D]">
                {activeTicket.redemptionCode}
              </span>
              <button
                type="button"
                onClick={() => handleCopyCode(activeTicket.redemptionCode)}
                className="p-1.5 rounded-lg border border-[#DDE4DA] text-[#55635B] hover:bg-[#EEF3EC]"
                aria-label="Sao chép mã"
              >
                {copiedCode ? <Check className="w-4 h-4 text-[#2E8B57]" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <p className="mt-3 text-xs text-[#55635B] leading-relaxed">
              Đưa mã QR này cho nhân viên tại cửa hàng đối tác để xác nhận nhận ưu đãi.
            </p>
            <button
              type="button"
              onClick={() => setActiveTicket(null)}
              className="mt-5 w-full rounded-xl bg-[#133C2D] py-2.5 text-sm font-semibold text-white hover:bg-[#1B4E3B]"
            >
              Xong
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
