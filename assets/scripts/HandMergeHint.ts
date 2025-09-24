// assets/scripts/HandMergeHint.ts
import { _decorator, Component, Node, Vec3, tween, Tween } from 'cc';
const { ccclass, property } = _decorator;

/** Bàn tay chạy qua–lại giữa 2 node theo worldPosition, luôn vẽ trên cùng. */
@ccclass('HandMergeHint')
export class HandMergeHint extends Component {
  @property({ type: Node, tooltip: 'Overlay để vẽ tay (Canvas/Effects). Bỏ trống = giữ parent hiện tại.' })
  overlayParent: Node | null = null;

  @property({ tooltip: 'Thu ngắn 2 đầu (px)' }) padding = 24;
  @property({ tooltip: 'Thời gian 1 chiều (s)' }) timeOneWay = 0.6;
  @property({ tooltip: 'Dừng ở mỗi đầu (s)' }) pauseAtEnds = 0.15;

  private _loop?: Tween<Node>;

  onLoad() {
    // Chỉ ẩn 1 lần khi load; KHÔNG ẩn trong onEnable (tránh tự tắt khi bạn bật node)
    this.node.active = false;
  }
  onDisable() { this.hide(); }

  public showBetween(a: Node, b: Node) {
    if (!a?.isValid || !b?.isValid) return;

    // Đưa về overlay và đẩy lên trên cùng
    const overlay = this.overlayParent ?? this.node.parent ?? a.parent;
    if (overlay && this.node.parent !== overlay) this.node.setParent(overlay, true);

    const canvas = this.node.scene?.getChildByName('Canvas');
    if (canvas && overlay?.parent === canvas) overlay.setSiblingIndex(canvas.children.length - 1);
    overlay?.setSiblingIndex(overlay.children.length - 1);

    // Tính 2 đầu có padding
    const aw = a.worldPosition.clone();
    const bw = b.worldPosition.clone();
    const dir = new Vec3(bw.x - aw.x, bw.y - aw.y, 0);
    const len = Math.hypot(dir.x, dir.y) || 1; dir.x/=len; dir.y/=len;

    const start = new Vec3(aw.x + dir.x * this.padding, aw.y + dir.y * this.padding, aw.z);
    const end   = new Vec3(bw.x - dir.x * this.padding, bw.y - dir.y * this.padding, bw.z);

    this._loop?.stop();
    this.node.setWorldPosition(start);
    this.node.active = true;

    const go   = tween(this.node).to(this.timeOneWay, { worldPosition: end }).delay(this.pauseAtEnds);
    const back = tween(this.node).set({ worldPosition: start }).delay(this.pauseAtEnds);
    this._loop = tween(this.node).then(go).then(back).union().repeatForever().start() as Tween<Node>;
  }

  public hide() {
    this._loop?.stop(); this._loop = undefined;
    this.node.active = false;
  }
}
