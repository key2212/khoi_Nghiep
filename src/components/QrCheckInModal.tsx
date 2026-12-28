import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, MapPin, QrCode, ShieldCheck, X } from 'lucide-react';
import { CollectionPoint, MaterialItem } from '../types';

interface QrCheckInModalProps {
  open: boolean;
  onClose: () => void;
  points: CollectionPoint[];
  initialPointId?: string | null;
  material?: MaterialItem | null;
  dailyEarnCount: number;
  dailyLimit: number;
  onConfirmCheckIn: (point: CollectionPoint, enteredCode: string) => Promise<{ ok: boolean; message: string }>;
}

export const QrCheckInModal: React.FC<QrCheckInModalProps> = ({
  open,
  onClose,
  points,
  initialPointId,
  material,
  dailyEarnCount,
  dailyLimit,
  onConfirmCheckIn,
}) => {
  const defaultPoint =
    points.find((p) => p.id === initialPointId) ||
    points.find((p) => !material || p.acceptedTypes.includes(material.id)) ||
    points[0];

  const [selectedPointId, setSelectedPointId] = useState<string>(defaultPoint?.id || '');
  const [codeInput, setCodeInput] = useState<string>(defaultPoint?.qrCode || '');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  if (!open) return null;

  const activePoint = points.find((p) => p.id === selectedPointId) || defaultPoint;

  const handleSelectPoint = (pointId: string) => {
    setSelectedPointId(pointId);
    const pt = points.find((p) => p.id === pointId);
    if (pt) {
      setCodeInput(pt.qrCode);
    }
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePoint) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const result = await onConfirmCheckIn(activePoint, codeInput.trim().toUpperCase());
      setFeedback(result);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-[#DDE4DA] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#EEF3EC]">
          <div>
            <h3 className="text-lg font-bold text-[#133C2D] flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#2E8B57]" />
              Xác nhận tại điểm thu gom
            </h3>
            <p className="mt-1 text-xs text-[#55635B]">
              Giới hạn chống gian lận hôm nay: <span className="font-mono tabular-nums font-semibold text-[#133C2D]">{dailyEarnCount}/{dailyLimit}</span> lượt cộng điểm
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#55635B] hover:bg-[#EEF3EC] transition-colors"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#18221D] mb-2">
              Chọn điểm thu gom
            </label>
            <select
              value={activePoint?.id || ''}
              onChange={(e) => handleSelectPoint(e.target.value)}
              className="w-full rounded-xl border border-[#DDE4DA] bg-[#F7F9F6] px-3.5 py-2.5 text-sm text-[#18221D] focus:border-[#2E8B57] focus:outline-none"
            >
              {points.map((pt) => (
                <option key={pt.id} value={pt.id}>
                  {pt.name}
                </option>
              ))}
            </select>
          </div>

          {activePoint && (
            <div className="rounded-xl bg-[#F7F9F6] border border-[#DDE4DA] p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="bg-white p-2.5 rounded-xl border border-[#DDE4DA] shrink-0">
                <QRCodeSVG value={activePoint.qrCode} size={96} fgColor="#133C2D" />
              </div>
              <div className="text-center sm:text-left space-y-1 min-w-0">
                <div className="text-sm font-semibold text-[#133C2D]">{activePoint.name}</div>
                <div className="text-xs text-[#55635B] flex items-center justify-center sm:justify-start gap-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{activePoint.address}</span>
                </div>
                <div className="text-xs font-mono font-semibold text-[#2E8B57] pt-1">
                  Mã QR trạm: {activePoint.qrCode}
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-[#18221D] mb-2">
              Nhập hoặc quét mã QR tại trạm
            </label>
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Ví dụ: ECOSCAN-QNU-A1"
              className="w-full rounded-xl border border-[#DDE4DA] px-3.5 py-2.5 text-sm font-mono text-[#18221D] focus:border-[#2E8B57] focus:outline-none"
              required
            />
            <p className="mt-1.5 text-xs text-[#55635B] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#2E8B57] shrink-0" />
              Mỗi lượt bỏ rác xác nhận bằng mã QR trạm và kiểm tra ảnh trùng lặp để chống gian lận điểm thưởng.
            </p>
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-sm font-medium flex items-start gap-2.5 ${
                feedback.ok
                  ? 'bg-[#EEF3EC] text-[#133C2D] border border-[#2E8B57]/30'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {feedback.ok && <CheckCircle2 className="w-4 h-4 text-[#2E8B57] shrink-0 mt-0.5" />}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#DDE4DA] text-sm font-medium text-[#55635B] hover:bg-[#EEF3EC] transition-colors"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={submitting || feedback?.ok === true}
              className="px-5 py-2.5 rounded-xl bg-[#2E8B57] text-white text-sm font-semibold hover:bg-[#133C2D] disabled:opacity-50 transition-colors"
            >
              {submitting
                ? 'Đang xác nhận...'
                : feedback?.ok
                  ? 'Đã cộng điểm'
                  : `Xác nhận & nhận ${material?.pointsAward ?? 10} điểm`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
