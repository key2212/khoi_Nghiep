import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Clock,
  ExternalLink,
  Flag,
  LocateFixed,
  MapPin,
  QrCode,
  X,
} from 'lucide-react';
import { CollectionPoint, MaterialItem } from '../types';
import { QNU_CENTER } from '../data/seedData';
import { formatDistance, haversineKm } from '../lib/imageUtils';

interface MapViewProps {
  points: CollectionPoint[];
  materials: MaterialItem[];
  initialFilterMaterialId?: string;
  onOpenCheckIn: (point: CollectionPoint) => void;
  onSubmitReport: (point: CollectionPoint, reason: string) => Promise<{ ok: boolean; message: string }>;
}

export const MapView: React.FC<MapViewProps> = ({
  points,
  materials,
  initialFilterMaterialId = 'all',
  onOpenCheckIn,
  onSubmitReport,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [filterType, setFilterType] = useState<string>(initialFilterMaterialId || 'all');
  const [selectedPointId, setSelectedPointId] = useState<string>(points[0]?.id || '');
  const [userCoords, setUserCoords] = useState<[number, number]>(QNU_CENTER);
  const [usingGps, setUsingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<CollectionPoint | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportFeedback, setReportFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (initialFilterMaterialId) {
      setFilterType(initialFilterMaterialId);
    }
  }, [initialFilterMaterialId]);

  const filteredPoints = useMemo(() => {
    return points
      .filter((pt) => {
        if (filterType === 'all') return true;
        if (filterType === 'reward') return pt.kind === 'reward' || pt.kind === 'both';
        return pt.acceptedTypes.includes(filterType);
      })
      .map((pt) => ({
        ...pt,
        distanceKm: haversineKm(userCoords[0], userCoords[1], pt.lat, pt.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [points, filterType, userCoords]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: QNU_CENTER,
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    filteredPoints.forEach((pt) => {
      const isSelected = pt.id === selectedPointId;
      const color =
        pt.kind === 'reward'
          ? '#84B82E'
          : pt.kind === 'both'
            ? '#133C2D'
            : '#2E8B57';

      const marker = L.circleMarker([pt.lat, pt.lng], {
        radius: isSelected ? 12 : 9,
        fillColor: color,
        color: '#ffffff',
        weight: isSelected ? 3.5 : 2.5,
        opacity: 1,
        fillOpacity: 0.95,
      });

      marker.bindTooltip(pt.name, { direction: 'top', offset: [0, -8] });
      marker.on('click', () => {
        setSelectedPointId(pt.id);
        map.panTo([pt.lat, pt.lng], { animate: true, duration: 0.35 });
      });
      marker.addTo(layer);
    });
  }, [filteredPoints, selectedPointId]);

  const handleLocateMe = () => {
    setGpsStatus(null);
    if (!navigator.geolocation) {
      setGpsStatus('Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUserCoords(coords);
        setUsingGps(true);
        setGpsStatus('Đã cập nhật vị trí hiện tại (chỉ dùng khi mở bản đồ).');
        mapRef.current?.setView(coords, 15, { animate: true });
      },
      () => {
        setGpsStatus('Không lấy được vị trí GPS. Đang lấy mốc Trường Đại học Quy Nhơn.');
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  const handleFocusPoint = (pt: CollectionPoint) => {
    setSelectedPointId(pt.id);
    mapRef.current?.setView([pt.lat, pt.lng], 16, { animate: true });
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    const res = await onSubmitReport(reportTarget, reportReason.trim());
    setReportFeedback(res);
    if (res.ok) {
      setReportReason('');
    }
  };

  const getMaterialShort = (id: string) => {
    const found = materials.find((m) => m.id === id);
    if (!found) return id;
    return found.code;
  };

  const filterButtons = [
    { id: 'all', label: 'Tất cả' },
    { id: 'reward', label: 'Điểm đổi quà' },
    { id: 'nhua-pet', label: 'Nhựa PET' },
    { id: 'giay-carton', label: 'Giấy & Carton' },
    { id: 'lon-kim-loai', label: 'Kim loại' },
    { id: 'hop-giay-trang-nhua', label: 'Hộp tráng nhựa' },
    { id: 'thuy-tinh', label: 'Thủy tinh' },
    { id: 'pin-dien-tu', label: 'Pin cũ' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#133C2D]">Bản đồ điểm thu gom & đổi quà</h1>
          <p className="mt-1 text-sm text-[#55635B]">
            Mạng lưới trạm EcoScan quanh Trường Đại học Quy Nhơn và các đối tác địa phương (OpenStreetMap).
          </p>
        </div>
        <button
          type="button"
          onClick={handleLocateMe}
          className="self-start md:self-auto inline-flex items-center gap-2 rounded-xl border border-[#DDE4DA] bg-white px-4 py-2.5 text-sm font-semibold text-[#133C2D] hover:bg-[#EEF3EC] transition-colors whitespace-nowrap shrink-0"
        >
          <LocateFixed className="w-4 h-4 text-[#2E8B57]" />
          {usingGps ? 'Cập nhật GPS' : 'Dùng vị trí của tôi'}
        </button>
      </div>

      {gpsStatus && (
        <p className="text-xs text-[#133C2D] bg-[#EEF3EC] border border-[#DDE4DA] rounded-xl px-4 py-2.5">
          {gpsStatus}
        </p>
      )}

      {/* Filter buttons */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {filterButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => setFilterType(btn.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
              filterType === btn.id
                ? 'bg-[#133C2D] text-white border-[#133C2D]'
                : 'bg-white text-[#55635B] border-[#DDE4DA] hover:bg-[#EEF3EC] hover:text-[#133C2D]'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Leaflet Map */}
        <div className="lg:col-span-7 bg-white border border-[#DDE4DA] rounded-2xl overflow-hidden">
          <div ref={mapContainerRef} className="w-full h-[420px] lg:h-[560px]" />
          <div className="px-4 py-3 border-t border-[#EEF3EC] text-xs text-[#55635B] flex flex-wrap items-center gap-4">
            <span>Trạm kép (thu gom & đổi quà): màu xanh đậm</span>
            <span aria-hidden="true">·</span>
            <span>Điểm thu gom: màu xanh lá</span>
            <span aria-hidden="true">·</span>
            <span>Điểm đổi quà: màu xanh cốm</span>
          </div>
        </div>

        {/* Points List */}
        <div className="lg:col-span-5 space-y-3 lg:max-h-[605px] lg:overflow-y-auto pr-1">
          {filteredPoints.length === 0 ? (
            <div className="bg-white border border-[#DDE4DA] rounded-2xl p-8 text-center text-sm text-[#55635B]">
              Chưa có điểm thu gom phù hợp với bộ lọc này.
            </div>
          ) : (
            filteredPoints.map((pt) => {
              const selected = pt.id === selectedPointId;
              const kindText =
                pt.kind === 'both'
                  ? 'Thu gom & đổi quà'
                  : pt.kind === 'reward'
                    ? 'Điểm đổi quà'
                    : 'Điểm thu gom';
              const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${pt.lat},${pt.lng}`;

              return (
                <article
                  key={pt.id}
                  onClick={() => handleFocusPoint(pt)}
                  className={`cursor-pointer bg-white rounded-2xl p-5 border transition-colors ${
                    selected ? 'border-[#2E8B57] ring-1 ring-[#2E8B57]/30' : 'border-[#DDE4DA] hover:border-[#2E8B57]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-[#55635B] flex items-center gap-2">
                        <span className="font-semibold text-[#2E8B57]">{kindText}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatDistance(pt.distanceKm)}</span>
                      </div>
                      <h3 className="mt-1 text-base font-bold text-[#133C2D]">{pt.name}</h3>
                    </div>
                  </div>

                  <div className="mt-2 space-y-1 text-xs text-[#55635B]">
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#133C2D]" />
                      <span>{pt.address}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0 text-[#133C2D]" />
                      <span>{pt.openingHours}</span>
                    </p>
                  </div>

                  <p className="mt-2.5 text-xs text-[#55635B] font-mono">
                    Nhận: {pt.acceptedTypes.map(getMaterialShort).join(' · ')}
                  </p>

                  {pt.description && (
                    <p className="mt-2 text-xs text-[#18221D] leading-relaxed">{pt.description}</p>
                  )}

                  <div
                    className="mt-4 pt-3 border-t border-[#EEF3EC] flex flex-wrap items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenCheckIn(pt)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#133C2D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1B4E3B] transition-colors whitespace-nowrap"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      Xác nhận QR
                    </button>
                    <a
                      href={gmapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDE4DA] px-3.5 py-2 text-xs font-semibold text-[#133C2D] hover:bg-[#EEF3EC] transition-colors whitespace-nowrap"
                    >
                      Chỉ đường <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setReportTarget(pt);
                        setReportFeedback(null);
                      }}
                      className="ml-auto inline-flex items-center gap-1 text-xs text-[#55635B] hover:text-amber-700 transition-colors whitespace-nowrap"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Báo sai
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Report modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#DDE4DA] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-lg font-bold text-[#133C2D]">Báo thông tin điểm thu gom</h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1.5 rounded-lg text-[#55635B] hover:bg-[#EEF3EC]"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#55635B]">{reportTarget.name}</p>
            <form onSubmit={handleReportSubmit} className="mt-4 space-y-4">
              <textarea
                rows={3}
                required
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Ví dụ: Điểm đóng cửa sớm hơn giờ ghi, đã ngưng nhận pin cũ..."
                className="w-full rounded-xl border border-[#DDE4DA] px-3.5 py-2.5 text-sm text-[#18221D] focus:border-[#2E8B57] focus:outline-none"
              />
              {reportFeedback && (
                <p className={`text-xs rounded-xl px-3.5 py-2.5 ${reportFeedback.ok ? 'bg-[#EEF3EC] text-[#133C2D]' : 'bg-amber-50 text-amber-800'}`}>
                  {reportFeedback.message}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#DDE4DA] text-sm font-medium text-[#55635B] hover:bg-[#EEF3EC]"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#133C2D] text-sm font-semibold text-white hover:bg-[#1B4E3B]"
                >
                  Gửi báo cáo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
