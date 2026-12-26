# Việc người dùng cần làm (`USER_TODO.md`)

Dashboard vẫn chạy đầy đủ ngay lập tức với Clock, Pomodoro, Weather, Computer Monitor (CPU/RAM/GPU/Disk/Net/Uptime) và chế độ **Demo Preview**. Các mục dưới đây là tùy chọn để bật thêm dữ liệu thật trên máy/VPS của bạn.

---

## 1. AI Usage (Antigravity → Claude → Codex)

Hiện tại trên máy chưa phát hiện `agy`, `claude`, hay `codex` trên `PATH`. Khi bạn đã cài và đăng nhập các CLI tương ứng:

- [ ] **Antigravity (`agy` CLI):**
  - Cài & đăng nhập `agy`.
  - *(Tùy chọn)* Gắn cầu nối statusline không phá hủy (sẽ giữ nguyên statusline cũ của bạn và có thể gỡ bất kỳ lúc nào):
    ```bash
    node scripts/agy-statusline-bridge.mjs --install
    # Gỡ cài đặt:
    node scripts/agy-statusline-bridge.mjs --uninstall
    ```
- [ ] **Claude Code (`claude` CLI):**
  - Cài & đăng nhập Claude Code.
  - Gắn cầu nối statusline không phá hủy (bạn tự chạy để giữ toàn quyền kiểm soát `~/.claude/settings.json`):
    ```bash
    node scripts/claude-statusline-bridge.mjs --install
    # Gỡ cài đặt:
    node scripts/claude-statusline-bridge.mjs --uninstall
    ```
  - Token/Request cục bộ sẽ tự đọc chỉ-đọc từ `~/.claude/projects/**/*.jsonl` (không lưu nội dung hội thoại, gắn nhãn `"trên máy này"`).
- [ ] **Codex (`codex` CLI):**
  - Cài & đăng nhập `codex` trên `PATH`. Dashboard sẽ tự gọi `codex app-server --listen stdio://` (`account/rateLimits/read`) và đóng tiến trình con sạch sẽ sau mỗi lần đọc.

## 2. Weather (Open-Meteo)

- [ ] Mặc định đang đặt **Ho Chi Minh City (`Asia/Ho_Chi_Minh`)**. Mở **Customize → Weather** để tìm và đổi sang thành phố của bạn hoặc chuyển `°C / °F`.

## 3. Nhiệt độ CPU/GPU trên Windows (Tùy chọn)

- [ ] Windows không cấp quyền đọc `MSAcpi_ThermalZoneTemperature` khi chạy non-admin. Nếu muốn hiển thị nhiệt độ CPU thật thay vì `–` (`unsupported`), cài và chạy **LibreHardwareMonitor** với **Remote Web Server** bật ở `http://127.0.0.1:8085`.

## 4. VPS Monitor (Multi-VPS)

- [ ] Copy thư mục `apps/vps-agent/` lên VPS Linux của bạn, rồi chạy `sudo bash install.sh` (agent mặc định bind `127.0.0.1:9410` và tự tạo Bearer token ngẫu nhiên).
- [ ] Kết nối an toàn qua **SSH tunnel** (`ssh -N -L 9410:127.0.0.1:9410 user@vps`) hoặc HTTPS reverse proxy.
- [ ] Mở **Customize → VPS**, thêm tên server, URL (vd `http://127.0.0.1:9410`) và dán Bearer token (token chỉ lưu phía backend `data/config.json`, không bao giờ trả về frontend hay `localStorage`).
