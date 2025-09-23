// assets/scripts/NextLevelBanner.ts
import { _decorator, Component, Node, Label, UIOpacity, tween } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('NextLevelBanner')
export class NextLevelBanner extends Component {
  @property({ type: Node, tooltip: 'Node chứa Label, đặt giữa màn hình (Canvas/UI/CenterBanner)' })
  bannerNode: Node | null = null;

  @property({ type: Label, tooltip: 'Label để hiện chữ' })
  label: Label | null = null;

  @property({ tooltip: 'Thời gian hiển thị (s)' })
  defaultDuration = 1.5;

  private _op?: UIOpacity;

  onLoad() {
    if (!this.bannerNode) this.bannerNode = this.node;
    if (!this.label) this.label = this.bannerNode?.getComponent(Label) ?? null;
    this._op = this.bannerNode?.getComponent(UIOpacity) ?? this.bannerNode?.addComponent(UIOpacity);
    if (this._op) this._op.opacity = 0;
    if (this.bannerNode) this.bannerNode.active = false;
  }

  /** Hiện chữ giữa màn hình trong `duration` giây rồi ẩn. */
  show(text = 'Next Level', duration?: number) {
    if (!this.bannerNode || !this._op) return;
    if (this.label) this.label.string = text;

    // đưa ra trước
    const parent = this.bannerNode.parent;
    if (parent) this.bannerNode.setSiblingIndex(parent.children.length - 1);

    // fade in -> giữ -> fade out
    this.bannerNode.active = true;
    this._op.opacity = 0;

    const hold = duration ?? this.defaultDuration;
    tween(this._op)
      .to(0.15, { opacity: 255 })
      .delay(Math.max(0, hold - 0.3))
      .to(0.15, { opacity: 0 })
      .call(() => { if (this.bannerNode) this.bannerNode.active = false; })
      .start();
  }
}
