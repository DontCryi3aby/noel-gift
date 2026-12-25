# Hiệu ứng âm thanh (tuỳ chọn)

Mọi hiệu ứng đều được tổng hợp sẵn bằng Web Audio. Nếu muốn thay bằng file riêng,
bỏ file vào đây rồi khai báo trong `audio.sounds` của `src/config/love.config.ts`:

`chime` · `sparkle` · `bells` · `whoosh` · `open` · `magic` · `heartbeat` · `firework` · `wish` · `click` · `pop`

```ts
sounds: { chime: 'sounds/chime.mp3', open: 'sounds/open.mp3' }
```

File lỗi / thiếu sẽ tự quay về âm thanh tổng hợp.
