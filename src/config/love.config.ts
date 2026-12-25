import type { LoveConfig } from './types';

/**
 * ✦ FILE CÁ NHÂN HÓA ✦
 *
 * Mọi chữ, ảnh, nhạc và tính năng đều nằm ở đây.
 * Thay nội dung trong file này là đủ — không cần đụng tới code Three.js.
 *
 * Ảnh: bỏ ảnh vào `public/photos/` rồi sửa `src` bên dưới (jpg, png, webp đều được).
 * Nhạc: bỏ file vào `public/music/` rồi điền `audio.music`.
 */
export const loveConfig: LoveConfig = {
  // ❶ Tên hai người
  boyfriendName: 'Ngọc Thạch',
  girlfriendName: 'Phạm Nhi', // ← ĐỔI THÀNH TÊN CÔ ẤY (sẽ hiện trên bầu trời ở cuối)
  skyName: undefined, // để trống = dùng girlfriendName

  // ❷ Ngày bắt đầu yêu nhau (dùng cho bộ đếm "Bên nhau")
  loveStartDate: '2026-01-27T20:00:00+07:00',

  // ❸ Ảnh kỷ niệm — treo trên cây dưới dạng polaroid (thứ tự ở đây = thứ tự khi lướt xem ảnh)
  //    focusY: điểm lấy nét khi cắt vuông (0 = mép trên, 1 = mép dưới) — ảnh dọc có mặt người thì ~0.35
  photos: [
    {
      src: 'photos/2aOboRKt2Dse17xY9xbOZwCYNQ3fPR3vdA5rSHaq.jpg',
      title: 'Hai đứa mình',
      caption: 'Chỉ cần hai đứa đứng cạnh nhau, tấm ảnh nào cũng trở thành tấm anh thích nhất.',
      focusY: 0.34,
    },
    {
      src: 'photos/2aOboRKswr9hlKwymk0vzxb2DNhhwZpXFeEDnlHU.jpg',
      title: 'Valentine đầu tiên',
      caption:
        'Lá thư em viết cho Valentine đầu tiên của hai đứa. Em mong “năm sau, và năm sau nữa” — anh hứa, năm nào cũng sẽ có anh ở bên.',
      date: '14.02.2026',
      focusY: 0.62,
    },
    {
      src: 'photos/2aOboRKswtCmycmq8J3hBhrAK4H4BmAgu9NKIQMq.jpg',
      title: 'Nghiêng đầu',
      caption: 'Mỗi lần em nghiêng đầu cười như thế này, anh lại thua em thêm một lần nữa.',
      focusY: 0.4,
    },
    {
      src: 'photos/2aOboRKswylmtIG958ZSlVB8q9pQxdyAe2pRLJAW.jpg',
      title: 'Thơm má',
      caption: 'Khoảnh khắc này về sau còn được vẽ lên chiếc bánh 100 ngày của tụi mình — vì nó dễ thương quá mà.',
      focusY: 0.38,
    },
    {
      src: 'photos/2aOboRKsxR20gr5l9OisUOrnZWOPQ2X6ipkoUWx6.jpg',
      title: '100 ngày yêu',
      caption: 'Một trăm ngày đầu tiên bên nhau. Anh muốn đếm tiếp — một nghìn, mười nghìn ngày, và hơn thế nữa.',
      focusX: 0.48,
      focusY: 0.42,
      zoom: 1.5,
    },
    {
      src: 'photos/2aOboRKsxKcEv5AaCHcAXFuGFLkMTgHOaxGlAuum.jpg',
      title: 'Áo hoa',
      caption: 'Em mặc gì cũng xinh, nhưng xinh nhất vẫn là lúc em nhìn anh như thế này.',
      focusY: 0.33,
    },
    {
      src: 'photos/2aOboRKsxSMsM9kODwiLKHFNSpnFi36jSrVFJLzk.jpg',
      title: 'Hoàng thượng',
      caption: 'Trong vương quốc nhỏ của hai đứa, em là hoàng thượng — còn anh nguyện làm người hầu cận cả đời.',
      focusY: 0.45,
    },
    {
      src: 'photos/2aOboRKsxSc6Cx5TWVqSr3fWw8if7P2erW1IigHQ.jpg',
      title: 'Bó hoa trên đường về',
      caption: 'Một bó hoa, một con đường quen và có nhau — với anh, thế là đủ cho một buổi tối thật đẹp.',
      focusY: 0.45,
    },
    {
      src: 'photos/2aOboRKt2EsHdvD5vAjVjSn49k0lsgCJCChsrTLU.jpg',
      title: 'Bó hoa Loopy',
      caption: 'Hoa hồng và những bé Loopy hồng — dễ thương lắm, nhưng vẫn chưa dễ thương bằng em.',
      focusY: 0.36,
    },
    {
      src: 'photos/2aOboRKswsWjDpOSXi4uGNGUv0Fkw5mJRAzrASg4.jpg',
      title: 'Tinh nghịch',
      caption: 'Cô gái hay làm trò của anh. Mỗi tấm ảnh em gửi đều đủ làm anh cười cả ngày.',
      focusY: 0.33,
    },
    {
      src: 'photos/2aOboRKsxKyDBCSs4Z59G0nTzqH8KeT4MZeXeXrM.jpg',
      title: 'Cây hoa tụi mình',
      caption: 'Cái cây đầu tiên hai đứa cùng nhau dựng nên — từng bông hoa nhỏ, từng chút một. Trước cả cây thông này.',
      focusX: 0.57,
      focusY: 0.5,
      zoom: 1.35,
    },
    {
      src: 'photos/2aOboRKt2DXNXnc5LPrr3FW1NBpE6uyejc3NTn8a.jpg',
      title: 'Một cái thơm',
      caption: 'Anh có thể chụp hàng trăm tấm ảnh, nhưng tấm nào có em cũng là tấm anh muốn giữ mãi.',
      focusY: 0.36,
    },
    {
      src: 'photos/2aOboRKsxJ8C1WBFL960AVM9KKmZt22Ex8JXBllA.jpg',
      title: 'Gần thật gần',
      caption: 'Gần đến mức anh thấy rõ nụ cười trong mắt em — và chẳng muốn rời đi chút nào.',
      focusY: 0.32,
    },
    {
      src: 'photos/2aOboRKt5RqO4A1zQLKtZnV5iGWAe9HflPRv7a2y.jpg',
      title: 'Quà 19/11',
      caption:
        'Em viết cho anh bằng đủ thứ tiếng, và câu nào anh cũng hiểu: luôn có một người đứng về phía anh. Anh cũng vậy — je t’aime beaucoup.',
      date: '19.11.2026',
      focusY: 0.45,
      zoom: 1.2,
    },
    {
      src: 'photos/2aOboRKt2DgkwAege2lVno8P08KTX0nxfqcrebNA.jpg',
      title: 'Trong mắt nhau',
      caption: 'Ở gần đến mức chỉ còn thấy đôi mắt — và trong mắt em có anh.',
    },
  ],

  // ❹ Quả châu đỏ — những lý do anh yêu em
  reasons: [
    'Vì từ khi có em, những ngày bình thường nhất cũng trở nên đặc biệt.',
    'Vì nụ cười của em có thể làm tan biến cả một ngày mệt mỏi của anh.',
    'Vì em luôn tin anh, kể cả những lúc anh chưa dám tin vào chính mình.',
    'Vì ở cạnh em, anh được là chính anh — không cần cố gắng trở thành ai khác.',
    'Vì em quan tâm anh bằng những điều nhỏ bé nhất, và anh chưa từng quên điều nào.',
    'Vì em là người đầu tiên anh muốn kể mỗi khi có chuyện vui.',
  ],

  // ❺ Quả châu vàng — lời chúc Giáng sinh
  wishes: [
    'Chúc em một mùa Giáng sinh thật ấm áp, an lành và ngập tràn tiếng cười.',
    'Mong năm mới em luôn khỏe mạnh, bình yên và được yêu thương thật nhiều.',
    'Chúc mọi điều em mong ước đều sẽ thành sự thật — từng chút, từng chút một.',
    'Chúc chúng mình còn cùng nhau đón thật nhiều, thật nhiều mùa Giáng sinh nữa.',
  ],

  // ❻ Phong thư — lời nhắn riêng
  letters: [
    {
      title: 'Cho những ngày em mệt',
      body: 'Nếu một ngày nào đó em thấy mệt, hãy nhớ rằng luôn có anh ở đây. Em không cần phải mạnh mẽ một mình đâu.',
    },
    {
      title: 'Điều anh chưa từng nói',
      body: 'Mỗi lần em cười, anh đều thầm cảm ơn vì mình được ở đó, được nhìn thấy khoảnh khắc ấy.',
    },
    {
      title: 'Một lời hứa nhỏ',
      body: 'Anh hứa sẽ luôn lắng nghe em — kể cả những câu chuyện không đầu không cuối lúc nửa đêm.',
    },
  ],

  // ❼ Bông tuyết — mỗi lần chạm là một lời yêu thương ngẫu nhiên
  snowflakeCount: 4,
  snowflakeMessages: [
    'Anh nhớ em, ngay cả khi em đang ngồi cạnh anh.',
    'Em là điều tuyệt vời nhất mà năm tháng mang đến cho anh.',
    'Thế giới rộng lớn lắm, nhưng anh chỉ muốn ở cạnh em thôi.',
    'Mỗi bông tuyết là một lần anh nghĩ về em. Vậy là ngoài kia đang có bão tuyết rồi đấy.',
    'Cảm ơn em vì đã chọn anh.',
    'Ở bên em, mùa đông cũng trở nên ấm áp.',
    'Em là bình yên của anh.',
    'Anh thích cách em gọi tên anh.',
  ],

  // ❽ Trái tim bí mật giấu giữa các tán lá
  secret: {
    title: 'Em tìm thấy rồi!',
    message:
      'Đây là trái tim của anh. Nó đã được giấu ở đây từ lâu, chỉ chờ đúng một người tìm thấy. Từ giờ, nó là của em.',
  },

  // ❾ Bức thư trong món quà cuối cùng
  finalLetter: {
    greeting: 'Gửi cô gái mà anh yêu,',
    paragraphs: [
      'Giáng sinh năm nay, anh không biết món quà nào có thể nói hết những điều anh muốn dành cho em.',
      'Vậy nên anh tạo ra một thế giới nhỏ này, nơi có những kỷ niệm của chúng mình, những lời anh muốn nói và cả những điều ước anh dành cho hai đứa.',
      'Cảm ơn em vì đã xuất hiện trong cuộc đời anh.',
      'Anh không hứa rằng mọi ngày sau này đều hoàn hảo, nhưng anh mong rằng trong những ngày đẹp nhất hay khó khăn nhất, chúng mình vẫn sẽ ở cạnh nhau.',
      'Giáng sinh an lành nhé, cô gái của anh.',
    ],
    closing: 'Anh yêu em.',
    signature: '— Anh',
  },

  // ❿ Lời dẫn của từng phân cảnh
  story: {
    intro: {
      lines: ['Giữa hàng tỷ người trên thế giới,', 'thật may mắn vì anh đã gặp được em...'],
      button: 'Bắt đầu điều kỳ diệu',
    },
    santa: {
      line: 'Có một người đã nhờ ông già Noel gửi món quà này đến em...',
      hint: 'Chạm vào hộp quà để mở',
    },
    tree: {
      line: 'Anh đã trang trí cây thông này bằng những điều khiến anh hạnh phúc nhất.',
    },
    explore: {
      hint: 'Chạm vào từng món đồ trên cây để khám phá',
      gestureTouch: 'Kéo để xoay · Chụm hai ngón để phóng to · Chạm hai lần để lại gần',
      gestureMouse: 'Kéo để xoay · Cuộn để phóng to · Nhấp đúp để lại gần',
      progress: 'Đã khám phá {x}/{y} điều yêu thương',
      complete: 'Em đã tìm thấy tất cả rồi ✦',
    },
    finalGift: {
      line: 'Còn một món quà cuối cùng, anh muốn tự tay trao cho em...',
      hint: 'Chạm để mở món quà cuối cùng',
    },
    finale: {
      button: 'Điều ước cuối cùng',
      lines: ['Điều ước của anh không nằm dưới gốc cây thông.', 'Điều ước của anh đang đọc những dòng chữ này.'],
      closing: 'Merry Christmas, my love.',
    },
    epilogue: {
      forgot: 'À, anh còn quên mất một điều...',
      final: 'Trong tất cả những mùa Giáng sinh còn lại của cuộc đời, anh hy vọng mùa nào cũng có em.',
    },
    end: {
      replay: 'Xem lại từ đầu',
      explore: 'Ở lại bên cây thông',
    },
  },

  // Khi nào món quà cuối hiện ra (những món chưa mở, em vẫn khám phá tiếp được sau phần kết):
  //   { photos: 5 } = xem đủ 5 ảnh, không bắt buộc mở quả châu, thư, bông tuyết
  //   20            = mở đủ 20 món bất kỳ
  //   'all'         = phải mở hết
  unlockFinalGiftAfter: { photos: 5 },

  // Thiệp Giáng sinh (nút "Tạo thiệp")
  postcard: {
    title: 'Merry Christmas',
    messages: [
      'Giáng sinh này và mọi Giáng sinh sau, mình vẫn ở cạnh nhau nhé.',
      'Cảm ơn em vì đã là món quà đẹp nhất của anh.',
      'Mong mùa đông nào cũng ấm áp như khi có em.',
    ],
  },

  // Âm thanh
  audio: {
    music: undefined, // VD: 'music/background.mp3'
    musicVolume: 0.55,
    sfxVolume: 0.8,
    proceduralMusic: true,
    sounds: {
      // VD: chime: 'sounds/chime.mp3',
    },
  },

  // Bật / tắt tính năng
  features: {
    magicMode: true,
    photoGalaxy: true,
    makeAWish: true,
    timeTogether: true,
    postcard: true,
    hiddenHeart: true,
    epilogue: true,
    skipIntro: true,
  },

  // Tuỳ chọn: thay ông già Noel tự dựng bằng model .glb của bạn
  models: {
    // santaSleigh: { src: 'models/santa.glb', scale: 1, rotationY: 0, offset: [0, 0, 0] },
  },
};
