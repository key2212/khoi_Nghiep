import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  MapPin,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  CollectionPoint,
  MaterialItem,
  ScanRecord,
  ScanResultPayload,
} from '../types';
import { formatDistance, haversineKm, normalizeAndCheckImage } from '../lib/imageUtils';
import { QNU_CENTER } from '../data/seedData';

interface ScanViewProps {
  materials: MaterialItem[];
  collectionPoints: CollectionPoint[];
  recentScans: ScanRecord[];
  seenHashes: Set<string>;
  onScanSaved: (record: {
    predictedMaterialId: string;
    predictedName: string;
    confirmedMaterialId: string;
    confirmedName: string;
    confidence: number;
    recyclable: boolean;
    imageHash: string;
  }) => Promise<string | null>;
  onCorrectLabel: (scanId: string | null, material: MaterialItem) => Promise<void>;
  onOpenCheckIn: (material: MaterialItem, pointId?: string) => void;
  onJumpToMap: (materialId: string) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_ecoscan_campus_1798389977647.jpg';

export const ScanView: React.FC<ScanViewProps> = ({
  materials,
  collectionPoints,
  recentScans,
  seenHashes,
  onScanSaved,
  onCorrectLabel,
  onOpenCheckIn,
  onJumpToMap,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [qualityWarning, setQualityWarning] = useState<string | null>(null);
  const [isDuplicateImage, setIsDuplicateImage] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResultPayload | null>(null);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('nhua-pet');
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [guideMaterialId, setGuideMaterialId] = useState<string>('nhua-pet');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    setScanError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Trình duyệt này chưa hỗ trợ mở camera trực tiếp. Hãy chọn ảnh từ máy.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      }, 60);
    } catch {
      setCameraError('Không thể truy cập camera (có thể bị từ chối quyền). Bạn có thể tải ảnh lên để quét.');
    }
  };

  const runAnalysis = async (blob: Blob) => {
    setScanning(true);
    setScanError(null);
    setScanResult(null);
    setQualityWarning(null);
    setIsDuplicateImage(false);

    try {
      const normalized = await normalizeAndCheckImage(blob);
      setPreviewUrl(normalized.previewUrl);
      setQualityWarning(normalized.qualityWarning);

      const dup = seenHashes.has(normalized.imageHash);
      setIsDuplicateImage(dup);

      const response = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: normalized.base64,
          mimeType: normalized.mimeType,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Không thể nhận diện ảnh lúc này.');
      }

      const result = data as ScanResultPayload;
      setScanResult(result);
      setSelectedMaterialId(result.materialId);
      setGuideMaterialId(result.materialId);

      const mat = materials.find((m) => m.id === result.materialId);
      const savedId = await onScanSaved({
        predictedMaterialId: result.materialId,
        predictedName: mat?.name || result.detectedItem,
        confirmedMaterialId: result.materialId,
        confirmedName: mat?.name || result.detectedItem,
        confidence: result.confidence,
        recyclable: mat ? mat.recyclable : result.recyclable,
        imageHash: normalized.imageHash,
      });
      setActiveScanId(savedId);
    } catch (error) {
      setScanError(error instanceof Error ? error.message : 'Đã xảy ra lỗi khi phân tích ảnh.');
    } finally {
      setScanning(false);
    }
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopCamera();
    canvas.toBlob(
      (blob) => {
        if (blob) {
          void runAnalysis(blob);
        }
      },
      'image/jpeg',
      0.88
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    void runAnalysis(file);
    e.target.value = '';
  };

  const handleManualCorrection = async (newMaterialId: string) => {
    setSelectedMaterialId(newMaterialId);
    setGuideMaterialId(newMaterialId);
    const mat = materials.find((m) => m.id === newMaterialId);
    if (mat) {
      await onCorrectLabel(activeScanId, mat);
    }
  };

  const resetScanner = () => {
    stopCamera();
    setPreviewUrl(null);
    setScanResult(null);
    setScanError(null);
    setQualityWarning(null);
    setIsDuplicateImage(false);
    setActiveScanId(null);
  };

  const activeMaterial =
    materials.find((m) => m.id === (scanResult ? selectedMaterialId : guideMaterialId)) ||
    materials[0];

  const matchingPoints = collectionPoints
    .filter((pt) => pt.status === 'active' && pt.acceptedTypes.includes(activeMaterial.id))
    .map((pt) => ({
      ...pt,
      distanceKm: haversineKm(QNU_CENTER[0], QNU_CENTER[1], pt.lat, pt.lng),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3);

  return (
    <div className="space-y-12">
      {/* Main 2-column Hero & Scanner split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[#2E8B57]">
              Shazam cho rác tái chế · Quy Nhơn & ĐH Quy Nhơn
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight text-[#133C2D] leading-[1.12] [text-wrap:balance]">
              Quét ảnh, biết cách phân loại trong 2 giây
            </h1>
            <p className="text-[15px] text-[#55635B] leading-relaxed max-w-xl">
              Chụp món đồ sắp bỏ để AI nhận diện chất liệu, xem ngay hướng dẫn sơ chế đúng cách, tìm điểm thu gom gần bạn và tích điểm xanh đổi cà phê hoặc cây xanh.
            </p>
          </div>

          {/* Interactive Camera / Upload Frame */}
          <div className="bg-white border border-[#DDE4DA] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#133C2D]">
              {cameraActive ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-6 border border-[#84B82E]/80 rounded-xl">
                    <div className="w-full h-0.5 bg-[#84B82E] ecoscan-scan-line" />
                  </div>
                </>
              ) : previewUrl ? (
                <>
                  <img
                    src={previewUrl}
                    alt="Ảnh vật phẩm đã chụp để phân loại"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {scanning && (
                    <div className="absolute inset-0 bg-[#133C2D]/55 backdrop-blur-[2px] flex flex-col items-center justify-center text-white px-4">
                      <RefreshCw className="w-7 h-7 animate-spin text-[#84B82E] mb-2.5" />
                      <p className="text-sm font-semibold">Đang nhận diện chất liệu bằng AI...</p>
                      <p className="text-xs text-white/80 mt-1">Ảnh đã được tự động xóa vị trí (EXIF)</p>
                    </div>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-center px-6 text-white">
                  <Camera className="w-10 h-10 text-[#84B82E] mb-3" />
                  <p className="text-base font-semibold">Đưa vật phẩm vào khung hình</p>
                  <p className="text-xs text-white/75 mt-1 max-w-xs">
                    Hỗ trợ chụp trực tiếp bằng camera hoặc tải ảnh JPG/PNG/WebP. Chụp từng món đồ nơi đủ sáng.
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {cameraError}
              </p>
            )}

            {qualityWarning && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {qualityWarning}
              </p>
            )}

            {isDuplicateImage && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                Hệ thống phát hiện ảnh gần trùng với lượt quét trước (chống gian lận điểm thưởng).
              </p>
            )}

            {scanError && (
              <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {scanError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {cameraActive ? (
                <>
                  <button
                    type="button"
                    onClick={captureFromCamera}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2E8B57] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#133C2D] transition-colors whitespace-nowrap"
                  >
                    <Camera className="w-4 h-4" />
                    Chụp & nhận diện ngay
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DDE4DA] text-sm font-medium text-[#55635B] hover:bg-[#EEF3EC] transition-colors whitespace-nowrap"
                  >
                    Hủy
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={scanning}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#133C2D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1B4E3B] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <Camera className="w-4 h-4" />
                    Mở camera quét
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={scanning}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#DDE4DA] bg-[#F7F9F6] px-5 py-2.5 text-sm font-semibold text-[#133C2D] hover:bg-[#EEF3EC] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4" />
                    Tải ảnh lên
                  </button>
                  {(previewUrl || scanResult) && (
                    <button
                      type="button"
                      onClick={resetScanner}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#DDE4DA] text-sm font-medium text-[#55635B] hover:bg-[#EEF3EC] transition-colors whitespace-nowrap"
                    >
                      Quét lại
                    </button>
                  )}
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="text-xs text-[#55635B] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#2E8B57] shrink-0" />
              <span>Quyền riêng tư: dữ liệu vị trí (EXIF) tự động bị xóa trước khi gửi phân tích.</span>
            </div>
          </div>
        </div>

        {/* Right side: Result panel OR Coastal campus visual */}
        <div className="lg:col-span-6 flex flex-col">
          {scanResult ? (
            <div className="flex-1 bg-white border border-[#DDE4DA] rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4 border-b border-[#EEF3EC] pb-4">
                  <div className="min-w-0">
                    <div className="text-xs text-[#55635B] flex flex-wrap items-center gap-2">
                      <span>{activeMaterial.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className={activeMaterial.recyclable ? 'text-[#2E8B57] font-semibold' : 'text-amber-700 font-semibold'}>
                        {activeMaterial.recyclable ? 'Tái chế được' : 'Không tái chế thông thường'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Độ tin cậy {scanResult.confidence}%
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {(scanResult.durationMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-2xl font-bold text-[#133C2D]">
                      {activeMaterial.name}
                    </h2>
                    <p className="mt-1 text-sm text-[#55635B]">
                      Nhận diện vật phẩm: <span className="font-medium text-[#18221D]">{scanResult.detectedItem}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs text-[#55635B]">Điểm thưởng</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#2E8B57]">
                      +{activeMaterial.pointsAward} đ
                    </div>
                  </div>
                </div>

                {scanResult.reasoning && (
                  <p className="text-sm text-[#18221D] leading-relaxed">
                    {scanResult.reasoning}
                  </p>
                )}

                {/* Manual label correction (required by PDF p.7 & p.11 for composite materials) */}
                <div className={`rounded-xl p-4 border ${scanResult.needsConfirmation ? 'bg-amber-50/80 border-amber-200' : 'bg-[#F7F9F6] border-[#DDE4DA]'}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#133C2D]">
                      {scanResult.needsConfirmation
                        ? 'Cần xác nhận lại (vật liệu ghép hoặc độ tin cậy thấp):'
                        : 'Chưa đúng chất liệu? Chọn lại nhãn để cải thiện mô hình:'}
                    </label>
                  </div>
                  <select
                    value={selectedMaterialId}
                    onChange={(e) => void handleManualCorrection(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-[#DDE4DA] bg-white px-3 py-2 text-sm text-[#18221D] focus:border-[#2E8B57] focus:outline-none"
                  >
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.code})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Prep guide steps */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#133C2D]">Hướng dẫn sơ chế trước khi bỏ</h3>
                    <span className="text-xs text-[#55635B]">{activeMaterial.binLabel}</span>
                  </div>
                  <ol className="space-y-2">
                    {(scanResult.quickPrepTips.length > 0 && selectedMaterialId === scanResult.materialId
                      ? scanResult.quickPrepTips
                      : activeMaterial.steps
                    ).map((step, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm text-[#18221D]">
                        <span className="font-mono text-xs font-semibold text-[#2E8B57] mt-0.5 tabular-nums w-5 shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  {activeMaterial.warning && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                      Lưu ý: {activeMaterial.warning}
                    </p>
                  )}
                </div>

                {/* Nearest matching drop-off points */}
                {matchingPoints.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-[#EEF3EC]">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#133C2D]">Điểm thu gom gần bạn</h3>
                      <button
                        type="button"
                        onClick={() => onJumpToMap(activeMaterial.id)}
                        className="text-xs font-semibold text-[#2E8B57] hover:underline inline-flex items-center gap-1"
                      >
                        Xem bản đồ <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="divide-y divide-[#EEF3EC]">
                      {matchingPoints.map((pt) => (
                        <div key={pt.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#18221D] truncate">{pt.name}</div>
                            <div className="text-xs text-[#55635B] flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span className="font-mono tabular-nums">{formatDistance(pt.distanceKm)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{pt.openingHours}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenCheckIn(activeMaterial, pt.id)}
                            className="px-3 py-1.5 rounded-lg border border-[#DDE4DA] text-xs font-semibold text-[#133C2D] hover:bg-[#EEF3EC] transition-colors whitespace-nowrap shrink-0"
                          >
                            Quét QR
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onOpenCheckIn(activeMaterial, matchingPoints[0]?.id)}
                disabled={isDuplicateImage}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2E8B57] px-5 py-3 text-sm font-semibold text-white hover:bg-[#133C2D] disabled:opacity-50 transition-colors"
              >
                <QrCode className="w-4 h-4" />
                {isDuplicateImage
                  ? 'Ảnh trùng lặp — không thể cộng điểm'
                  : `Xác nhận bỏ rác tại trạm để nhận +${activeMaterial.pointsAward} điểm`}
              </button>
            </div>
          ) : (
            <div className="flex-1 rounded-2xl overflow-hidden border border-[#DDE4DA] bg-[#133C2D] relative min-h-[360px]">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Sinh viên Đại học Quy Nhơn phân loại chai nhựa và thùng carton tại trạm tái chế"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover lg:absolute lg:inset-0"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#133C2D] to-[#2E8B57]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0C281E]/90 via-[#0C281E]/25 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
                <p className="text-xs font-medium text-[#CFE4A9]">
                  Một lần quét · Bốn giá trị
                </p>
                <h2 className="mt-2 text-2xl font-bold leading-snug max-w-md">
                  Biến thao tác phân loại rườm rà thành một lần chụp nhanh
                </h2>
                <p className="mt-2 text-sm text-white/85 max-w-md">
                  Dự án sinh viên Khoa Công nghệ thông tin – Trường Đại học Quy Nhơn. Quét miễn phí, nhận điểm xanh đổi cà phê và cây sen đá tại đối tác địa phương.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4-column Workflow Strip (full width below hero split) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-y border-[#DDE4DA] py-8">
        {[
          { num: '01.', title: 'Nhận diện chất liệu', desc: 'AI phân tích ảnh trong khoảng 2 giây, hỗ trợ xác nhận lại khi vật liệu ghép nhiều lớp.' },
          { num: '02.', title: 'Hướng dẫn sơ chế', desc: 'Rửa sạch, tháo nắp, bóp dẹp hoặc dán cực pin rõ ràng theo từng loại rác.' },
          { num: '03.', title: 'Chỉ điểm thu gom', desc: 'Bản đồ Quy Nhơn định vị trạm thu gom và điểm đổi quà gần nhất, có giờ mở cửa.' },
          { num: '04.', title: 'Tích điểm & đổi quà', desc: 'Quét mã QR tại trạm để xác thực chống gian lận, cộng điểm đổi voucher địa phương.' },
        ].map((step) => (
          <div key={step.num} className="space-y-1.5">
            <div className="font-mono text-xs font-semibold text-[#2E8B57]">{step.num}</div>
            <h3 className="text-base font-bold text-[#133C2D]">{step.title}</h3>
            <p className="text-sm text-[#55635B] leading-relaxed">{step.desc}</p>
          </div>
        ))}
      </section>

      {/* Interactive Prep Guide Library */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#133C2D]">Cẩm nang sơ chế theo chất liệu</h2>
            <p className="mt-1 text-sm text-[#55635B]">
              Chọn loại rác để xem cách xử lý đúng và điểm thu gom tiếp nhận gần Trường ĐH Quy Nhơn.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {materials.map((mat) => {
            const selected = (scanResult ? selectedMaterialId : guideMaterialId) === mat.id;
            return (
              <button
                key={mat.id}
                type="button"
                onClick={() => {
                  setGuideMaterialId(mat.id);
                  if (scanResult) setSelectedMaterialId(mat.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                  selected
                    ? 'bg-[#133C2D] text-white border-[#133C2D]'
                    : 'bg-white text-[#55635B] border-[#DDE4DA] hover:bg-[#EEF3EC] hover:text-[#133C2D]'
                }`}
              >
                {mat.name}
              </button>
            );
          })}
        </div>

        <div className="bg-white border border-[#DDE4DA] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <div className="text-xs text-[#55635B] flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold text-[#133C2D]">{activeMaterial.code}</span>
              <span aria-hidden="true">·</span>
              <span>{activeMaterial.category}</span>
              <span aria-hidden="true">·</span>
              <span>{activeMaterial.binLabel}</span>
            </div>
            <h3 className="text-xl font-bold text-[#133C2D]">{activeMaterial.name}</h3>
            <ol className="space-y-3 pt-1">
              {activeMaterial.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-[#18221D]">
                  <span className="font-mono text-xs font-semibold text-[#2E8B57] mt-0.5 tabular-nums w-6 shrink-0">
                    0{idx + 1}.
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
            {activeMaterial.warning && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mt-2">
                Lưu ý: {activeMaterial.warning}
              </p>
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-[#EEF3EC] pt-6 lg:pt-0 lg:pl-8">
            <div className="space-y-2">
              <div className="text-xs text-[#55635B]">Thưởng điểm khi xác nhận tại trạm</div>
              <div className="text-3xl font-bold font-mono tabular-nums text-[#2E8B57]">
                +{activeMaterial.pointsAward} điểm
              </div>
              <p className="text-xs text-[#55635B]">
                Hiện có <span className="font-semibold text-[#133C2D] tabular-nums">{matchingPoints.length}</span> điểm thu gom gần nhất tiếp nhận nhóm vật liệu này.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => onJumpToMap(activeMaterial.id)}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#DDE4DA] px-4 py-2.5 text-sm font-semibold text-[#133C2D] hover:bg-[#EEF3EC] transition-colors whitespace-nowrap"
              >
                <MapPin className="w-4 h-4" />
                Tìm điểm gần nhất
              </button>
              <button
                type="button"
                onClick={() => onOpenCheckIn(activeMaterial, matchingPoints[0]?.id)}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#133C2D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1B4E3B] transition-colors whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                Xác nhận QR
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Recent scans summary (if any) */}
      {recentScans.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[#133C2D]">Lượt quét gần đây của bạn</h2>
          <div className="bg-white border border-[#DDE4DA] rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-[#EEF3EC] text-xs font-semibold text-[#55635B]">
                  <th className="py-3 px-5">Chất liệu xác nhận</th>
                  <th className="py-3 px-4">Độ tin cậy</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-5 text-right">Điểm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EC] text-sm">
                {recentScans.slice(0, 5).map((scan) => (
                  <tr key={scan.id} className="hover:bg-[#F7F9F6] transition-colors">
                    <td className="py-3 px-5 font-medium text-[#18221D]">
                      {scan.confirmedName}
                      {scan.confirmedMaterialId !== scan.predictedMaterialId && (
                        <span className="ml-2 text-xs text-[#55635B]">(đã sửa nhãn)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#55635B]">{scan.confidence}%</td>
                    <td className="py-3 px-4 text-xs text-[#55635B]">
                      {scan.verifiedAtDropOff ? (
                        <span className="text-[#2E8B57] font-semibold">Đã xác nhận tại trạm</span>
                      ) : (
                        'Chờ mang đến điểm thu gom'
                      )}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-[#2E8B57]">
                      {scan.pointsEarned > 0 ? `+${scan.pointsEarned}` : '0'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
