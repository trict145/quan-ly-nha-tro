# Sao lưu tự động lên Google Drive: 4 bước

**1. Tạo thư mục và mã bí mật**
Trên Drive tạo thư mục (ví dụ "Sao lưu nhà trọ"), KHÔNG chia sẻ cho ai. Mở thư mục, chép phần sau `/folders/` trên thanh địa chỉ (FOLDER_ID).
Tự đặt một mã bí mật dài ít nhất 24 ký tự ngẫu nhiên.

**2. Dán mã vào Apps Script**
Vào script.google.com > Dự án mới > xóa hết > dán `google/Code.gs` > kiểm tra FOLDER_ID > Lưu. Vào Cài đặt dự án > Thuộc tính tập lệnh > thêm `BACKUP_SECRET` = mã bí mật.
Chọn hàm `kiemTra` > Chạy > cấp quyền cho chính tài khoản của mình.

**3. Triển khai Web App**
Triển khai > Tùy chọn triển khai mới > loại "Ứng dụng web" > Thực thi với tư cách: **Tôi** > Người có quyền truy cập: **Bất kỳ ai** > Triển khai > chép URL kết thúc bằng `/exec`.
(Ai biết URL đều gọi được, nên script chỉ nhận yêu cầu có đúng SECRET. Sửa mã sau này: Quản lý triển khai > Sửa > Phiên bản mới.)

**4. Dán biến môi trường vào Vercel**
Project > Settings > Environment Variables:
- `GOOGLE_DRIVE_WEBHOOK_URL` = URL `/exec`
- `BACKUP_SECRET` = mã bí mật ở bước 1

Deploy lại. Trong app: tab Dữ liệu > nhập mã bí mật (bản Cloud không cần, dùng đăng nhập Admin) > **Lưu lên Google Drive ngay** > thấy dấu ✅ thì bật tự động.

## Lưu ý
- Tệp trên Drive chứa họ tên, SĐT người thuê, chỉ số điện. **Ảnh CCCD không được gửi lên Drive**; muốn sao lưu cả ảnh, dùng "Tải bản sao lưu".
- Tự động sao lưu chạy khi app đang mở: sau khi sửa khoảng 10 giây; nếu đóng sớm hoặc mất mạng, lần mở sau sẽ gửi.
- Tài khoản Google của trường có thể chặn quyền "Bất kỳ ai"; khi đó dùng tài khoản Google cá nhân.
