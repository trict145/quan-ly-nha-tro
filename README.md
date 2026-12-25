# Quản lý nhà trọ (bản thử)
React + TypeScript + Tailwind, build ra một tệp HTML duy nhất.

    npm install
    npm run dev      # chạy thử
    npm run build    # tạo dist/index.html

## Cấu trúc
src/types.ts            schema: Area, Room, LayoutBlock, Tenant, StayHistory, ElectricReading
src/services/             types (hợp đồng), localRepo + localAuth (dùng thử), supabase (cloud)
supabase/schema.sql       bảng, RLS, kho ảnh riêng tư
DEPLOY.md, .env.example   hướng dẫn đưa lên Vercel
src/db/seed.ts          dữ liệu mẫu
src/store.ts            state dùng chung và hàm suy ra trạng thái phòng
src/lib/                layout (mẫu dãy, chống chồng khối), util (tiền, ngày, CSV, nén ảnh)
src/components/         FloorPlan, RoomSheet, Residents, ReadingForm, ui
src/views/              Phòng, Tiền điện, Lịch sử cư trú, Dữ liệu
