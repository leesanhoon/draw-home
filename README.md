# Vẽ Đường Về Nhà

Game giải đố vẽ đường: kéo một đường từ mỗi nhân vật về ngôi nhà cùng màu. Khi vẽ xong, mọi người cùng đi với tốc độ như nhau. Không được để ai đụng nhau, đụng xe hay bị chó đuổi. Mẹo: vẽ vòng tròn để một người đi chậm lại.

Chơi: https://drawhome.tanninh.id.vn

- `game/`: HTML5 canvas, không cần build (logic.js, levels.js, gfx.js, main.js)
- `node tools/solve.js`: giải tự động cả 12 màn, kiểm tra đường thẳng luôn thua, sinh `game/solutions.js` cho nút gợi ý
- `tools/playtest.js`: chạy thử trên Chromium (kéo chuột thật + chạy lời giải từng màn)

Hình vẽ bằng code, font Be Vietnam Pro (OFL).
