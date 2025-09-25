// // assets/scripts/SimpleDownloadOverlay.ts
// import {
//   _decorator,
//   Component,
//   Node,
//   Button,
//   Sprite,
//   Color,
//   Widget,
//   UIOpacity,
//   BlockInputEvents,
//   UITransform,
//   Canvas,
//   sys,
// } from 'cc';
// const { ccclass, property } = _decorator;

// @ccclass('SimpleDownloadOverlay')
// export class SimpleDownloadOverlay extends Component {
//   @property({ type: Node, tooltip: 'Nền xám mờ full màn (Node có Sprite + Widget)' })
//   dim: Node | null = null;

//   @property({ type: Button, tooltip: 'Nút Download ở giữa' })
//   downloadBtn: Button | null = null;

//   @property({ tooltip: 'Link tải (store/landing page)' })
//   downloadUrl: string = 'https://play.google.com/store/apps/details?id=com.csc.flower.zombie.plant';

//   @property({ tooltip: 'Bấm Download xong thì ẩn overlay' })
//   autoHideOnClick: boolean = true;

//   onLoad() {
//     // Chặn click xuyên ở cả Overlay và Dim
//     this.node.getComponent(BlockInputEvents) || this.node.addComponent(BlockInputEvents);
//     this.dim?.getComponent(BlockInputEvents) || this.dim?.addComponent(BlockInputEvents);

//     // Gắn handler cho nút
//     this.downloadBtn?.node.off(Button.EventType.CLICK, this.onClickDownload, this);
//     this.downloadBtn?.node.on(Button.EventType.CLICK, this.onClickDownload, this);

//     // Ép full màn (chạy 2 lần để an toàn sau khi Canvas/Widget cập nhật)
//     this.fitToCanvas();
//     this.scheduleOnce(() => this.fitToCanvas(), 0);

//     // Ẩn mặc định
//     this.node.active = false;
//   }

//   onEnable() {
//     this.fitToCanvas();
//   }

//   /** Hiện overlay (có thể truyền URL mới) */
//   show(url?: string) {
//     if (url) this.downloadUrl = url;
//     this.node.active = true;

//     // Đưa lên trên cùng
//     const p = this.node.parent;
//     if (p) this.node.setSiblingIndex(p.children.length - 1);

//     this.fitToCanvas();
//   }

//   /** Ẩn overlay */
//   hide() {
//     this.node.active = false;
//   }

//   // ===== helpers =====
//   private fitToCanvas() {
//     // Lấy kích thước Canvas
//     const canvas = this.node.scene?.getComponentInChildren(Canvas);
//     const canvasUT = canvas?.node.getComponent(UITransform)
//                    ?? this.node.parent?.getComponent(UITransform);
//     if (!canvasUT) return;

//     // 1) Ép chính Overlay full Canvas
//     const overlayUT = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
//     overlayUT.setContentSize(canvasUT.contentSize);

//     const overlayW = this.node.getComponent(Widget) ?? this.node.addComponent(Widget);
//     overlayW.isAlignTop = overlayW.isAlignBottom = overlayW.isAlignLeft = overlayW.isAlignRight = true;
//     overlayW.top = overlayW.bottom = overlayW.left = overlayW.right = 0;
//     overlayW.updateAlignment();

//     // 2) Ép Dim full Canvas
//     if (this.dim) {
//       const dimUT = this.dim.getComponent(UITransform) ?? this.dim.addComponent(UITransform);
//       dimUT.setContentSize(canvasUT.contentSize);
//       this.dim.setPosition(0, 0, 0);

//       const dimW = this.dim.getComponent(Widget) ?? this.dim.addComponent(Widget);
//       dimW.isAlignTop = dimW.isAlignBottom = dimW.isAlignLeft = dimW.isAlignRight = true;
//       dimW.top = dimW.bottom = dimW.left = dimW.right = 0;
//       dimW.updateAlignment();

//       const sp = this.dim.getComponent(Sprite) ?? this.dim.addComponent(Sprite);
//       if (!sp.spriteFrame) {
//         // NHẮC: phải gán 1 SpriteFrame trắng 1×1 trong Inspector,
//         // nếu không Sprite sẽ không hiển thị màu.
//         console.warn('[SimpleDownloadOverlay] Dim chưa có SpriteFrame. Hãy gán 1 sprite trắng 1×1.');
//       }
//       sp.color = new Color(0, 0, 0, 180); // xám mờ nhìn xuyên

//       this.dim.getComponent(UIOpacity) ?? this.dim.addComponent(UIOpacity);
//       this.dim.getComponent(BlockInputEvents) || this.dim.addComponent(BlockInputEvents);
//     }

//     // 3) Đặt nút ở giữa Overlay (nếu muốn chắc chắn)
//     if (this.downloadBtn) {
//       this.downloadBtn.node.setPosition(0, 0, 0);
//     }
//   }

//   private onClickDownload = () => {
//     this.openURL(this.downloadUrl);
//     if (this.autoHideOnClick) this.hide();
//     this.node.emit('overlay:download_clicked', this.downloadUrl);
//   };

//   /** Mở URL – hỗ trợ các SDK playable; fallback sys.openURL */
//   private openURL(url: string) {
//     const w: any = globalThis as any;
//     try {
//       if (w?.mraid?.open) { w.mraid.open(url); return; }          // MRAID
//       if (typeof w?.FBPlayableOnCTAClick === 'function') {         // Facebook
//         w.FBPlayableOnCTAClick();
//         sys.openURL(url);
//         return;
//       }
//       if (w?.dapi?.openStoreUrl) { w.dapi.openStoreUrl(url); return; } // ironSource
//     } catch {}
//     sys.openURL(url);
//   }
// }
