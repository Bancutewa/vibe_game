# Diệt Quỷ: Huyết Ấn

Game hành động anime đi cảnh ngang, với góc nhìn 2D, nhân vật hoạt ảnh toàn thân và hiệu ứng chiêu thức có khối 3D. Bản này có chiến dịch 8 màn, phòng luyện combo và **Khế ước săn quỷ**: một mạng, bốn ải, chọn ấn nâng cấp giữa các ải.

## Chạy trên Windows

Cần [Git](https://git-scm.com/) để clone, [Node.js 22 trở lên](https://nodejs.org/) và trình duyệt Chrome hoặc Edge. Không cần cài thư viện npm, API key, tài khoản hoặc database.

Mở PowerShell hoặc terminal trong VS Code:

```powershell
git clone https://github.com/Bancutewa/vibe_game.git
cd vibe_game
npm.cmd start
```

Nếu dùng bản ZIP, giải nén rồi mở terminal trong thư mục có `package.json`. Bỏ qua hai lệnh clone và cd. Mở **http://127.0.0.1:8000/**, rồi bấm **Luyện combo** hoặc **Chơi ngay**. Bấm **Ctrl+C** để tắt server.
Có thể mở `play-windows.cmd` để khởi động bằng nhấp đúp, sau đó mở địa chỉ được in trong cửa sổ.

| Vấn đề | Cách xử lý |
| --- | --- |
| PowerShell chặn `npm.ps1` | Dùng `npm.cmd start` hoặc `node tools/serve.cjs`. Không cần đổi chính sách thực thi. |
| Cổng 8000 đang bận | Chạy `npm.cmd start -- 8080`, rồi mở http://127.0.0.1:8080/. |
| Mở `dist/index.html` trực tiếp không chạy | Dùng URL của server. Game tải module JavaScript, mô hình và âm thanh qua HTTP. |
| Không nghe tiếng | Bấm biểu tượng loa, hoặc vào trận trước. Trình duyệt có thể chặn tự phát âm thanh trước lần tương tác đầu tiên. |
| Báo không có WebGL | Game tự chuyển sang chế độ đồ họa dùng CPU. |
| Không thấy tiến độ từ bản web | Tiến độ được lưu theo từng địa chỉ trong trình duyệt. Bản localhost không đọc save của bản online. |

macOS/Linux: dùng `npm start` thay cho `npm.cmd start`.

## Phím mặc định

| Phím | Thao tác |
| --- | --- |
| **A / D** hoặc **← / →** | Chạy trái / phải |
| **W / S** hoặc **↑ / ↓** | Chọn hướng chiêu. Giữ S để rời bệ. |
| **J** | Đánh thường, giữ để nối chuỗi |
| **K** | Nhảy, bấm lần nữa khi trên không để nhảy đúp |
| **L** | Lướt; có thể ngắt hồi đòn trong cửa sổ cho phép |
| **U / I / O** | Kỹ năng miễn phí / chưởng tốn ma lực / phối chiêu có hồi chiêu. Giữ W hoặc S để đổi biến thể. Mỗi vũ khí có 9 chiêu riêng. |
| **Q / T**, **1–4** | Đổi theo cặp / chọn trực tiếp Kiếm, Súng, Xích, Găng |
| **F** | Đòn riêng cũ của vũ khí |
| **↓, → + P** | Tuyệt kỹ khi nhìn phải, cần 100 Ấn lực. Đảo hướng ngang khi nhìn trái. |
| **Esc** | Tạm dừng |

**Thử trong Luyện combo:** bấm **2** để chọn Súng, rồi bấm **S+U → I → O → W+I → U**, cách nhau khoảng ¼ giây. Mỗi vũ khí có chuỗi mẫu riêng trong phần hướng dẫn. Không cần hất mục tiêu lên để nối chưởng.

Mở [Xưởng chuyển động](http://127.0.0.1:8000/motion-lab.html), chọn **Kiếm**, bật **Hiệu ứng** và bật/tắt **Khối 3D** ở mốc **0,85 giây** để so sánh. Tắt hiệu ứng để nhìn rõ chuyển động toàn thân.

Menu **Phím cũ** quay về bộ điều khiển trước đây. **Đấu trường 3D** và **Thiên Lô** là hai bản chơi lưu trữ.

## Kiểm thử và mã nguồn

```powershell
npm.cmd test
```

- `dist/`: mã nguồn HTML/CSS/JS được phục vụ trực tiếp. Không cần bước build.
- `dist/arena-core.js`: mô phỏng, dữ liệu combo, vũ khí, kẻ địch và tám màn.
- `dist/arena-main.js`, `arena-scene.js`, `arena-audio.js`: điều khiển và HUD, đồ họa, âm thanh.
- `dist/arena-action-clips.js`, `arena-volume-fx.js`: các khung chuyển động toàn thân và hiệu ứng 3D được vẽ cùng nhân vật.
- `dist/hunt-run.js`: lượt săn một mạng, nhánh nâng cấp, không ghi đè tiến độ chiến dịch.
- `dist/assets/`: mô hình, hình nền, hiệu ứng âm và nhạc dùng trong game. `dist/vendor/` có thư viện Three.js kèm [giấy phép](dist/vendor/THREE-LICENSE.txt).
- `tests/`: kiểm thử gameplay, combo, hồi quy, tiến độ, tài nguyên. Xem [COMBAT.md](COMBAT.md) nếu muốn sửa hệ chiến đấu.

Server đi kèm chỉ mở trên máy đang chạy. Không dùng nó làm máy chủ public.
