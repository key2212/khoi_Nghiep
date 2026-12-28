import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="text-xs font-medium text-[#2E8B57]">
        Đã cài đặt trên thiết bị
      </span>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-xl bg-[#133C2D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1B4E3B] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4" />
        Cài đặt ứng dụng EcoScan
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-[#DDE4DA] bg-white px-4 py-2.5 text-sm font-medium text-[#133C2D] hover:bg-[#EEF3EC] transition-colors whitespace-nowrap shrink-0"
      >
        <Smartphone className="w-4 h-4" />
        {isIOS ? 'Thêm vào màn hình chính' : 'Hướng dẫn cài đặt PWA'}
      </button>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 border border-[#DDE4DA] shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-lg font-bold text-[#133C2D]">Cài đặt EcoScan như ứng dụng</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1.5 rounded-lg text-[#55635B] hover:bg-[#EEF3EC]"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-sm text-[#55635B] leading-relaxed">
              {isIOS ? (
                <>
                  <p>1. Nhấn nút <strong className="text-[#18221D]">Chia sẻ</strong> trên thanh công cụ Safari.</p>
                  <p>2. Chọn <strong className="text-[#18221D]">Thêm vào Màn hình chính</strong>.</p>
                  <p>3. Mở EcoScan từ biểu tượng để quét rác nhanh không cần mở trình duyệt.</p>
                </>
              ) : (
                <>
                  <p>Trên Chrome / Edge, nhấn biểu tượng cài đặt ở thanh địa chỉ trình duyệt hoặc mở menu <strong className="text-[#18221D]">Thêm → Cài đặt EcoScan</strong>.</p>
                  <p>Ứng dụng hỗ trợ mở nhanh camera và xem lại hướng dẫn sơ chế ngay cả khi mạng yếu.</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#133C2D] py-2.5 text-sm font-semibold text-white hover:bg-[#1B4E3B] transition-colors"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Đang ngoại tuyến — hiển thị dữ liệu đã lưu trên máy</span>
    </div>
  );
};
