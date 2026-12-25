# Đưa lên Vercel (chỉ làm khi đã sẵn sàng)
1. Supabase: tạo dự án > SQL Editor > chạy `supabase/schema.sql`.
2. Authentication: tắt "Allow new users to sign up" > Users > Add user (email, mật khẩu mạnh).
3. SQL Editor: chạy dòng `insert into public.admins ...` ở cuối schema.sql với email đó.
4. Vercel: Import dự án (Framework: Vite, Build: `npm run build`, Output: `dist`).
5. Environment Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (lấy ở Project Settings > API). Deploy lại sau khi thêm.
6. Chuyển dữ liệu đang có: ở bản dùng thử bấm "Tải bản sao lưu", ở bản cloud bấm "Khôi phục từ tệp".

Lưu ý: thiếu hai biến trên thì app chạy chế độ dùng thử (dữ liệu nằm trên máy, khóa chỉ che màn hình).
Nhiều thiết bị cùng sửa một dòng thì lần lưu sau cùng thắng; tải lại trang để thấy dữ liệu mới.

7. Sao lưu Google Drive: xem `HUONG_DAN_DRIVE.md`.

8. Chế độ lưu trên máy: Admin (mật khẩu tạm do chủ trọ đặt khi yêu cầu, đổi ngay) tạo tài khoản cho người khác; mỗi tài khoản có dữ liệu riêng trên thiết bị đó. Chế độ Cloud chưa có trang quản lý tài khoản.
