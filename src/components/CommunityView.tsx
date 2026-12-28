import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GreenChallenge, LeaderboardEntry } from '../types';
import { FINANCIAL_PROJECTION, ORG_IMPACT_STATS } from '../data/seedData';

interface CommunityViewProps {
  leaderboard: LeaderboardEntry[];
  challenges: GreenChallenge[];
  currentUserId?: string | null;
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  leaderboard,
  challenges,
  currentUserId,
}) => {
  const [section, setSection] = useState<'org' | 'finance'>('org');

  const sortedBoard = [...leaderboard].sort((a, b) => b.points - a.points).slice(0, 10);
  const totalOrgScans = ORG_IMPACT_STATS.reduce((s, r) => s + r.scans, 0);
  const totalOrgVerified = ORG_IMPACT_STATS.reduce((s, r) => s + r.verified, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#133C2D]">Cộng đồng & bảng điều khiển tổ chức</h1>
          <p className="mt-1 text-sm text-[#55635B]">
            Theo dõi thử thách sống xanh, bảng xếp hạng sinh viên – cư dân và kế hoạch tài chính dự án EcoScan.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EEF3EC] rounded-xl self-start md:self-auto">
          <button
            type="button"
            onClick={() => setSection('org')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              section === 'org' ? 'bg-white text-[#133C2D] shadow-xs' : 'text-[#55635B] hover:text-[#133C2D]'
            }`}
          >
            Trường học & Xếp hạng
          </button>
          <button
            type="button"
            onClick={() => setSection('finance')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              section === 'finance' ? 'bg-white text-[#133C2D] shadow-xs' : 'text-[#55635B] hover:text-[#133C2D]'
            }`}
          >
            Kế hoạch tài chính 3 năm
          </button>
        </div>
      </div>

      {section === 'org' ? (
        <div className="space-y-8">
          {/* Org KPI row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-[#DDE4DA] rounded-2xl p-6">
            <div>
              <div className="text-xs text-[#55635B]">Tổng lượt quét thử nghiệm</div>
              <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#133C2D]">
                {totalOrgScans.toLocaleString('vi-VN')}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#55635B]">Lượt xác nhận tại trạm</div>
              <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#2E8B57]">
                {totalOrgVerified.toLocaleString('vi-VN')}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#55635B]">Đơn vị tham gia</div>
              <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#133C2D]">
                {ORG_IMPACT_STATS.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#55635B]">Thử thách đang mở</div>
              <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#133C2D]">
                {challenges.length}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Org Impact Chart */}
            <div className="lg:col-span-7 bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#133C2D]">Hoạt động theo khoa & khu dân cư</h2>
                <p className="text-xs text-[#55635B]">So sánh lượt quét phân loại và lượt mang đến trạm xác nhận QR.</p>
              </div>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ORG_IMPACT_STATS} margin={{ top: 10, right: 12, left: -12, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF3EC" vertical={false} />
                    <XAxis
                      dataKey="org"
                      tick={{ fontSize: 11, fill: '#55635B' }}
                      tickLine={false}
                      axisLine={{ stroke: '#DDE4DA' }}
                      interval={0}
                      angle={-12}
                      textAnchor="end"
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#55635B' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #DDE4DA',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Bar dataKey="scans" name="Lượt quét" fill="#133C2D" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="verified" name="Xác nhận QR" fill="#84B82E" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Active green challenges */}
            <div className="lg:col-span-5 bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-5">
              <h2 className="text-lg font-bold text-[#133C2D]">Thử thách sống xanh</h2>
              <div className="divide-y divide-[#EEF3EC]">
                {challenges.map((ch) => {
                  const pct = Math.min(100, Math.round((ch.currentScans / ch.targetScans) * 100));
                  return (
                    <div key={ch.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                      <div className="text-xs text-[#55635B]">
                        {ch.orgUnit} · Hạn {ch.endDate}
                      </div>
                      <h3 className="text-sm font-bold text-[#133C2D]">{ch.title}</h3>
                      <p className="text-xs text-[#55635B]">{ch.description}</p>
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-mono tabular-nums">
                          <span className="text-[#18221D] font-semibold">
                            {ch.currentScans}/{ch.targetScans} lượt
                          </span>
                          <span className="text-[#2E8B57] font-semibold">{pct}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#EEF3EC] overflow-hidden">
                          <div
                            className="h-full bg-[#2E8B57] rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <p className="text-xs text-[#2E8B57] font-medium">Thưởng: {ch.rewardText}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Public Non-PII Leaderboard */}
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-[#133C2D]">Bảng xếp hạng điểm xanh</h2>
            <div className="bg-white border border-[#DDE4DA] rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="border-b border-[#EEF3EC] text-xs font-semibold text-[#55635B]">
                    <th className="py-3 px-5">Hạng</th>
                    <th className="py-3 px-4">Thành viên</th>
                    <th className="py-3 px-4">Đơn vị / Khoa</th>
                    <th className="py-3 px-4 text-right">Đã xác nhận</th>
                    <th className="py-3 px-5 text-right">Điểm xanh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3EC] text-sm">
                  {sortedBoard.map((entry, idx) => {
                    const isMe = entry.userId === currentUserId;
                    return (
                      <tr
                        key={entry.userId}
                        className={isMe ? 'bg-[#EEF3EC]/65' : 'hover:bg-[#F7F9F6]'}
                      >
                        <td className="py-3 px-5 font-mono tabular-nums font-semibold text-[#133C2D]">
                          #{idx + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#18221D]">
                          {entry.displayName} {isMe && <span className="text-xs text-[#2E8B57] font-normal">(Bạn)</span>}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#55635B]">{entry.orgUnit}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#55635B]">
                          {entry.totalVerified}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums font-bold text-[#2E8B57]">
                          {entry.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Exact numbers from PDF pages 14-18 */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-[#DDE4DA] rounded-2xl p-6">
            <div>
              <div className="text-xs text-[#55635B]">Tổng đầu tư ban đầu</div>
              <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#133C2D]">
                59,6 <span className="text-sm font-normal text-[#55635B]">tr đ</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#55635B]">Tổng nhu cầu vốn đề xuất</div>
              <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#133C2D]">
                150 <span className="text-sm font-normal text-[#55635B]">tr đ</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#55635B]">Doanh thu Năm 3 dự báo</div>
              <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#2E8B57]">
                1.050 <span className="text-sm font-normal text-[#55635B]">tr đ</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#55635B]">Lợi nhuận Năm 3</div>
              <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#2E8B57]">
                +102 <span className="text-sm font-normal text-[#55635B]">tr đ</span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#DDE4DA] rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#133C2D]">Dự báo doanh thu & chi phí (triệu đồng)</h2>
              <p className="text-xs text-[#55635B]">
                Theo hồ sơ dự án EcoScan – ĐH Quy Nhơn: đạt hòa vốn vận hành cuối năm 2 và có lãi vận hành rõ rệt từ năm 3.
              </p>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={FINANCIAL_PROJECTION} margin={{ top: 10, right: 16, left: -8, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF3EC" vertical={false} />
                  <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#55635B' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#55635B' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    formatter={(val: unknown) => `${Number(val).toLocaleString('vi-VN')} tr đ`}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #DDE4DA', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="revenue" name="Tổng doanh thu" fill="#2E8B57" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="totalCost" name="Tổng chi phí" fill="#133C2D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#DDE4DA] rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#EEF3EC] text-xs font-semibold text-[#55635B]">
                  <th className="py-3 px-5">Chỉ tiêu</th>
                  <th className="py-3 px-4 text-right">Năm 1</th>
                  <th className="py-3 px-4 text-right">Năm 2</th>
                  <th className="py-3 px-5 text-right">Năm 3</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3EC] text-sm tabular-nums">
                <tr>
                  <td className="py-3 px-5 font-medium">MAU (người dùng hoạt động/tháng)</td>
                  <td className="py-3 px-4 text-right font-mono">2.000</td>
                  <td className="py-3 px-4 text-right font-mono">12.000</td>
                  <td className="py-3 px-5 text-right font-mono">40.000</td>
                </tr>
                <tr>
                  <td className="py-3 px-5 font-medium">Số đối tác / tổ chức trả phí</td>
                  <td className="py-3 px-4 text-right font-mono">6 / 2</td>
                  <td className="py-3 px-4 text-right font-mono">20 / 8</td>
                  <td className="py-3 px-5 text-right font-mono">50 / 20</td>
                </tr>
                <tr>
                  <td className="py-3 px-5 font-medium">Phí đối tác & hoa hồng đổi quà (tr đ)</td>
                  <td className="py-3 px-4 text-right font-mono">54</td>
                  <td className="py-3 px-4 text-right font-mono">228</td>
                  <td className="py-3 px-5 text-right font-mono">660</td>
                </tr>
                <tr>
                  <td className="py-3 px-5 font-medium">Gói tổ chức & tài trợ (tr đ)</td>
                  <td className="py-3 px-4 text-right font-mono">44</td>
                  <td className="py-3 px-4 text-right font-mono">156</td>
                  <td className="py-3 px-5 text-right font-mono">390</td>
                </tr>
                <tr className="bg-[#EEF3EC]/60 font-semibold text-[#133C2D]">
                  <td className="py-3 px-5">Tổng doanh thu (tr đ)</td>
                  <td className="py-3 px-4 text-right font-mono">98</td>
                  <td className="py-3 px-4 text-right font-mono">384</td>
                  <td className="py-3 px-5 text-right font-mono">1.050</td>
                </tr>
                <tr>
                  <td className="py-3 px-5 font-medium">Lợi nhuận trong năm (tr đ)</td>
                  <td className="py-3 px-4 text-right font-mono text-amber-800">(110,4)</td>
                  <td className="py-3 px-4 text-right font-mono text-amber-800">(4,8)</td>
                  <td className="py-3 px-5 text-right font-mono text-[#2E8B57] font-bold">102</td>
                </tr>
                <tr>
                  <td className="py-3 px-5 font-medium">Điểm hòa vốn tháng / Doanh thu tháng</td>
                  <td className="py-3 px-4 text-right font-mono">12,4 / 8,2</td>
                  <td className="py-3 px-4 text-right font-mono">32,4 / 32,0</td>
                  <td className="py-3 px-5 text-right font-mono">79,0 / 87,5</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[#55635B]">
            Nhóm thực hiện: Phạm Thành Danh · Đoàn Lê Hưng · Huỳnh Thị Kiều Nguyên · Trần Mai Ái Xinh — Khoa Công nghệ thông tin, Trường Đại học Quy Nhơn.
          </p>
        </div>
      )}
    </div>
  );
};
