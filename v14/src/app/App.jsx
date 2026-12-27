import { NavLink, Route, Routes } from "react-router-dom";
import { motion } from "motion/react";
import {
  Album,
  Award,
  GalleryVertical,
  Gem,
  House,
  Settings,
  Sparkles
} from "lucide-react";

const sections = [
  { to: "/", label: "Tổng quan", icon: House },
  { to: "/summon", label: "Triệu hồi", icon: Sparkles },
  { to: "/collection", label: "Thư viện", icon: Album },
  { to: "/showcase", label: "Trưng bày", icon: GalleryVertical },
  { to: "/ranking", label: "Xếp hạng", icon: Award },
  { to: "/settings", label: "Cài đặt", icon: Settings }
];

function Placeholder({ title, description }) {
  return (
    <motion.section
      className="page-panel"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      <span className="eyebrow"><Gem size={14} /> STARry COLLECTION</span>
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="notice">
        Đây là khung nền V14. Chức năng tương ứng sẽ được chuyển sang sau khi
        hoàn tất kiểm kê và kiểm thử logic V13.
      </div>
    </motion.section>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Sparkles size={21} /></div>
          <div>
            <strong>STARRY</strong>
            <span>C-DRAMA CARDS · V14</span>
          </div>
        </div>
        <nav aria-label="Điều hướng chính">
          {sections.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === "/"}>
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">A NEW FOUNDATION · SAME COLLECTION</div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><span className="status-dot" /> BẢN TÁI CẤU TRÚC ĐANG PHÁT TRIỂN</div>
          <span className="version">V14.0 · REACT</span>
        </header>
        <Routes>
          <Route path="/" element={<Placeholder title="Một chương mới bắt đầu" description="Nền tảng React đang được dựng song song với phiên bản V13 để bảo vệ dữ liệu và trải nghiệm hiện tại." />} />
          <Route path="/summon" element={<Placeholder title="Triệu hồi" description="Khu vực triệu hồi thẻ sẽ được chuyển đổi ở giai đoạn tính năng." />} />
          <Route path="/collection" element={<Placeholder title="Thư viện thẻ" description="Bộ sưu tập, tìm kiếm, bộ lọc và hồ sơ thẻ." />} />
          <Route path="/showcase" element={<Placeholder title="Trưng bày" description="Không gian dành cho LR, EX và SP." />} />
          <Route path="/ranking" element={<Placeholder title="Bảng xếp hạng" description="Hệ thống xếp hạng và tính điểm." />} />
          <Route path="/settings" element={<Placeholder title="Cài đặt" description="Sao lưu, khôi phục và tùy chỉnh trải nghiệm." />} />
        </Routes>
      </main>
    </div>
  );
}