# Spike KRPano 1.25

Thử nghiệm của M00, không phải code sản phẩm. Kết quả và kết luận: `docs/KRPANO.md`.

Cần `vendor/krpano/` ở thư mục gốc (hoặc đặt `KRPANO_DIR`) và Google Chrome (`CHROME_PATH`).

```
pnpm install --ignore-workspace
node build.mjs     # makepano, protect, encrypt -> .out/
node server.mjs    # http://localhost:8777/?skin=classic
node test.mjs      # tự kiểm: kéo thả, đổi skin, protect, encrypt (tắt server.mjs trước)
```

Trên trang: bấm "Thêm hotspot" rồi kéo chấm vừa hiện; "Đổi skin" đổi giữa classic và gold, tour.xml giữ nguyên.
Tham số: `?viewer=plain|domain|full|noee|nojs|pxml|local|demo`, `&xml=string`.

`.out/` chứa viewer sinh từ license trên máy: **không bao giờ commit**.
