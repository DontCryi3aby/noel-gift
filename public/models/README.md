# Model 3D (tuỳ chọn)

Ông già Noel, xe trượt tuyết và tuần lộc đều được dựng bằng code nên không cần file nào.
Nếu bạn có model `.glb` (có giấy phép sử dụng rõ ràng), bỏ vào đây và khai báo:

```ts
models: { santaSleigh: { src: 'models/santa.glb', scale: 1, rotationY: 0, offset: [0, 0, 0] } }
```

Model cần hướng mặt về trục +Z. Tải lỗi thì tự dùng lại bản dựng bằng code.
