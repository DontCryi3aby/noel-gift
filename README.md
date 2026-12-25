# ✦ Christmas With You

Một thế giới Giáng sinh 3D tương tác — món quà kỹ thuật số làm riêng cho người anh yêu.
Three.js + TypeScript + Vite + GSAP. Chạy hoàn toàn tĩnh (không cần backend), deploy thành một đường link là gửi được.

---

## 1. Chạy thử

Cần Node.js 20.19+ (hoặc 22.12+).

```bash
npm install
npm run dev
```

Mở `http://localhost:5173`. Muốn thử trên điện thoại: điện thoại và máy tính dùng chung Wi‑Fi, mở địa chỉ
`Network: http://192.168.x.x:5173` mà terminal in ra.

```bash
npm run build     # kiểm tra kiểu + đóng gói vào thư mục dist/
npm run preview   # xem thử bản build tại http://localhost:4173
```

---

## 2. Câu chuyện

| Cảnh | Nội dung |
|---|---|
| 1 · A Christmas Night | Màn đen → tuyết rơi → camera trôi qua rừng, trăng lên, hai hàng đèn lồng lần lượt bừng sáng → tự chuyển sang cảnh 2. Nhạc bật ở cú chạm đầu tiên của em (trình duyệt không cho tự phát). Cây thông **chưa** xuất hiện. |
| 2 · Santa's Delivery | Ông già Noel + 5 tuần lộc (Rudolph mũi đỏ phát sáng) bay theo đường cong, để lại vệt bụi vàng, thả hộp quà lơ lửng xuống trước mặt em. Em phải tự chạm để mở. |
| 3 · The Birth of Our Tree | Hộp quà bật nắp → hàng nghìn hạt xoắn ốc bay lên ghép thành cây → thân, tán lá, dây cườm, đèn, quả châu, ảnh và ngôi sao lần lượt hiện ra; camera quay trọn một vòng. |
| 4 · Explore Our Memories | Kéo xoay, chụm/cuộn để phóng to, chạm hai lần để lại gần. Ảnh polaroid bay ra khỏi cây kèm lời kể; quả châu đỏ = lý do anh yêu em; quả châu vàng = lời chúc; phong thư = lời nhắn; bông tuyết = lời yêu ngẫu nhiên; một **trái tim bí mật** trốn trong hốc lá phía sau cây. Bộ đếm "Đã khám phá X/Y điều yêu thương" (mỗi món tính một lần, trái tim bí mật là phần thưởng thêm). |
| 5 · The Final Gift | Xem đủ 5 ảnh → ngôi sao rực sáng, dải hạt chạy từ đỉnh xuống gốc, hộp quà đỏ ruy băng vàng hiện ra → mở ra bức thư tình gõ từng chữ. |
| 6 · Christmas Finale | **Điều ước cuối cùng**: camera lùi xa, ông già Noel bay vòng quanh cây, hạt vàng bay lên thành trái tim khổng lồ, pháo hoa (có cả pháo hoa hình trái tim). |
| ✦ Epilogue | Tưởng như đã hết… vài giây sau: *"À, anh còn quên mất một điều..."* → toàn bộ đèn trên cây tắt → những hạt ánh sáng từ cây bay lên, ghép thành **tên em** trên bầu trời → *"Trong tất cả những mùa Giáng sinh còn lại của cuộc đời, anh hy vọng mùa nào cũng có em."* → Xem lại / Ở lại bên cây thông. |

Chế độ đặc biệt (thanh điều khiển dưới cùng): **Phép màu** (cây tan thành trái tim rồi trở lại),
**Thiên hà ảnh** (mọi ảnh bay thành các vòng quỹ đạo, chạm để xem lớn), **Ước nguyện** (điều ước hoá thành
ngôi sao mới, lưu trên máy), **Bên nhau** (đếm ngày/giờ/phút/giây), **Tạo thiệp** (lưu/chia sẻ ảnh thiệp),
**Góc nhìn** (đặt lại camera), **Xem lại** (chạy lại từ đầu). Góc trên: nhạc nền, hiệu ứng âm thanh, toàn màn hình.

---

## 3. Cá nhân hoá — chỉ cần sửa `src/config/love.config.ts`

Không cần đụng tới code Three.js. Mọi thứ đều có chú thích tiếng Việt trong file.

**Quan trọng nhất:**

```ts
boyfriendName: 'Anh',
girlfriendName: 'Em yêu',        // ← tên cô ấy — sẽ được ghép bằng hạt sáng trên bầu trời ở cuối
skyName: undefined,             // muốn chữ trên trời khác tên (vd: 'Bé Mây') thì điền vào đây
loveStartDate: '2024-02-14T20:00:00+07:00',
```

> Tên trên bầu trời dùng font viết tay Great Vibes (có đủ dấu tiếng Việt). Tên ngắn (1–2 chữ) đẹp nhất.

### Thay ảnh

1. Bỏ ảnh vào `public/photos/` (jpg, png, webp, heic đã đổi sang jpg…), ví dụ `public/photos/01.jpg`.
2. Sửa danh sách `photos` trong config:

```ts
photos: [
  { src: 'photos/01.jpg', title: 'Lần đầu gặp', caption: 'Ngày hôm ấy…', date: '14.02.2024' },
  …
],
```

- `title` là dòng chữ viết tay dưới tấm polaroid — nên ngắn (2–4 chữ).
- Thêm/bớt ảnh thoải mái, cây tự sắp xếp lại. Thứ tự trong danh sách = thứ tự khi lướt xem ảnh lớn.
- Ảnh dọc/ngang đều được: trên cây tự cắt vuông, khi mở xem lớn thì hiện đầy đủ.
- Cắt vuông bị mất mặt người? Thêm `focusY` (0 = mép trên, 1 = mép dưới) — ảnh dọc chụp selfie thường để `0.33–0.4`.
  Ảnh ngang thì dùng `focusX` (0 = trái, 1 = phải). Vật chính quá nhỏ trong khung thì thêm `zoom: 1.3` để cắt chặt hơn.
- Ảnh điện thoại nặng vài MB vẫn chạy, nhưng nên thu nhỏ còn ~1280–1600px cạnh dài để tải nhanh.
- Ảnh lỗi hoặc sai đường dẫn sẽ tự hiện tranh giữ chỗ, trang không bao giờ bị hỏng.

### Lời yêu thương

`reasons` (quả châu đỏ), `wishes` (quả châu vàng), `letters` (phong thư), `snowflakeMessages` + `snowflakeCount`
(bông tuyết), `secret` (trái tim bí mật), `finalLetter` (bức thư cuối), `story` (lời dẫn từng cảnh),
`postcard` (lời chúc gợi ý trên thiệp). Số món trên cây = số dòng bạn viết.

`unlockFinalGiftAfter: { photos: 5 }` — xem đủ 5 ảnh là món quà cuối hiện ra (xem trên cây hay trong Thiên hà ảnh đều tính, mỗi ảnh một lần). Các món chưa mở em vẫn khám phá tiếp được sau phần kết. Cách khác: `20` = mở đủ 20 món bất kỳ, `'all'` = phải mở hết.

### Nhạc

Mặc định là hộp nhạc *Silent Night* tự tổng hợp bằng Web Audio (giai điệu thuộc phạm vi công cộng — không cần file).
Muốn dùng bài của hai bạn: bỏ `background.mp3` vào `public/music/` rồi điền `audio.music: 'music/background.mp3'`.
Hiệu ứng âm thanh cũng có thể thay bằng file riêng qua `audio.sounds` (xem `public/sounds/README.md`).

### Bật / tắt tính năng

`features: { magicMode, photoGalaxy, makeAWish, timeTogether, postcard, hiddenHeart, epilogue, skipIntro }`

### Tiêu đề khi gửi link

Messenger/Zalo hiển thị tiêu đề & mô tả lấy từ `index.html` (`<title>`, `og:title`, `og:description`).
Mặc định: *"Có một món quà dành cho em ✦"* — giữ bí mật, đừng để lộ nội dung. Có thể thêm `og:image` nếu muốn ảnh xem trước.

---

## 4. Deploy thành đường link

Chạy `npm run build`, thư mục `dist/` chính là toàn bộ website. Bản build dùng đường dẫn tương đối nên chạy được ở bất kỳ đâu.

- **Netlify Drop (nhanh nhất, không cần cài gì):** vào <https://app.netlify.com/drop>, kéo thả thư mục `dist/` → nhận link ngay.
  Có thể đổi tên miền con trong *Site configuration → Change site name* (vd `giang-sinh-cua-em.netlify.app`).
- **Vercel:** đẩy code lên GitHub → <https://vercel.com/new> → Import repo (tự nhận Vite: build `npm run build`, output `dist`).
  Hoặc dùng CLI: `npx vercel` rồi `npx vercel --prod`.
- **Cloudflare Pages:** Create project → kết nối repo → build command `npm run build`, output `dist`.
- **GitHub Pages:** build rồi đẩy nội dung `dist/` lên nhánh `gh-pages` (vd `npx gh-pages -d dist`) và bật Pages cho nhánh đó.

> Link nên dùng HTTPS (các dịch vụ trên đều có sẵn) để âm thanh và nút chia sẻ thiệp hoạt động tốt trên điện thoại.

---

## 5. Kiểm tra trước khi gửi

- Mở link trên **chính điện thoại** (iPhone/Android), bật tiếng, xem hết một lượt.
- Lối tắt xem nhanh từng phân cảnh (chỉ để bạn kiểm tra, cô ấy không thấy):
  - `?scene=explore` — vào thẳng cây thông
  - `?scene=final` — coi như đã khám phá hết → món quà cuối, bức thư, finale
  - `?scene=finale` — xem finale + tên trên bầu trời
  - `?scene=epilogue` — chỉ xem đoạn "À, anh còn quên mất một điều..."
  - `?quality=low|medium|high` — ép mức đồ hoạ
- Tiến trình khám phá và điều ước được lưu trên trình duyệt đang dùng (localStorage). Sau khi thử xong, bấm **Xem lại**
  (biểu tượng ↺) để xoá tiến trình — tránh lỡ tay "khám phá hộ" trên máy mà cô ấy sẽ dùng.

---

## 6. Kỹ thuật

- **Kết xuất:** WebGLRenderer, ACES tone mapping, EffectComposer (RenderPass → UnrealBloomPass → vignette + film grain → OutputPass), MSAA trên máy mạnh, env map PMREM tự tạo để quả châu phản chiếu ánh đèn ấm.
- **Hạt GPU:** tuyết, sao, hạt cây biến hình (hộp quà → cây → trái tim → tên em) chạy hoàn toàn trong vertex shader theo quỹ đạo xoắn ốc; hệ hạt ring-buffer cho vệt sáng, pháo hoa, lấp lánh.
- **Instancing:** cành thông (lá kim răng cưa cắt trong shader, tuyết đọng theo pháp tuyến + nhiễu), dây cườm, đèn nháy (shader đuổi sáng), quả châu, rừng thông, đèn lồng.
- **Dựng hình bằng code:** ông già Noel, xe trượt tuyết, 5 tuần lộc có chân phi nước đại, hộp quà nhung/satin, ngôi sao — không dùng model ngoài (có thể thay bằng `.glb` qua `models.santaSleigh`).
- **Hiệu năng:** tự phân hạng thiết bị (high/medium/low) để chỉnh số hạt, số cây, MSAA, độ phân giải; tự hạ pixel ratio khi FPS thấp; biên dịch shader trước khi vào cảnh; bundle 3D tải lười sau màn loading; ảnh tải lười; tôn trọng `prefers-reduced-motion`.
- **Camera:** hai chế độ tách biệt — điện ảnh (GSAP điều khiển, OrbitControls tắt) và tự do (người dùng điều khiển, mọi cú bay tự động tạm khoá controls) nên không bao giờ giật/xung đột.
- **Dự phòng:** không có WebGL → trang 2D vẫn đủ ảnh, lời yêu và bức thư; mất WebGL context → nhắc tải lại.

```
src/
  config/        love.config.ts (sửa ở đây) · types.ts
  core/          Engine (renderer, post-processing, adaptive DPR) · CameraRig · Picker (raycast, chạm/kéo/chạm đúp)
  world/         Sky (trời, sao, trăng) · Ground · Forest · Lanterns · Snow · Atmosphere (sương, bokeh) · ShootingStars
  objects/       SantaSleigh · GiftBox · PhotoLibrary · tree/ (ChristmasTree, cành, ngôi sao, đồ trang trí)
  effects/       MorphParticles · SparkleSystem · Fireworks · shapes (trái tim 3D, lấy mẫu chữ)
  story/         Experience (điều phối) · scenes/ (intro, santa, treeBirth, finalGift, finale + epilogue)
  modes/         MagicMode · PhotoGalaxy · WishSky · postcard
  audio/         AudioManager (hiệu ứng tổng hợp) · MusicBox (Silent Night)
  ui/            UI (lớp phủ, thẻ, bức thư, bảng) · icons · fallback
public/
  photos/  music/  sounds/  models/  textures/
```

## 7. Bản quyền tài nguyên

- Font tự host qua `@fontsource` (Cormorant Garamond, Be Vietnam Pro, Dancing Script, Great Vibes) — giấy phép SIL Open Font License.
- Nhạc nền mặc định: *Silent Night* (Franz Xaver Gruber, 1818) — phạm vi công cộng, tổng hợp lại bằng code.
- Mọi texture, model, âm thanh còn lại đều được tạo bằng code trong dự án. Không tải tài nguyên từ bên thứ ba khi chạy.
