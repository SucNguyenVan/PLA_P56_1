// Cocos Creator 3.x
import {
  _decorator, Component, Node, Button, UIOpacity, UITransform,
  UIRenderer, Vec3, tween, Tween
} from 'cc';
const { ccclass, property } = _decorator;

@ccclass('HandTapFight')
export class HandTapFight extends Component {
  @property({ type: Node, tooltip: 'Nút Fight cần gợi ý' })
  targetButton: Node | null = null;

  @property({ type: Node, tooltip: 'Canvas/Effects để vẽ trên cùng (nên gán)' })
  overlayParent: Node | null = null;

  @property({ tooltip: 'Độ lệch từ TÂM nút (đơn vị world)' })
  offsetFromButton: Vec3 = new Vec3(0, -20, 0);

  @property({ tooltip: 'Độ lệch khi “ấn xuống”' })
  pressOffset: Vec3 = new Vec3(0, -10, 0);

  @property({ tooltip: 'Scale khi ấn' }) pressScale = 0.9;
  @property({ tooltip: 'Thời gian 1 nhịp ấn (s)' }) pressDuration = 0.12;
  @property({ tooltip: 'Dừng giữa các nhịp (s)' }) pauseDuration = 0.35;

  @property({ tooltip: 'Tự hiện khi bật node (thường để OFF, gọi showLater() sau khi bật nút)' })
  autoShow = false;

  private _op!: UIOpacity;
  private _loop?: Tween<Node>;
  private _listening = false;

  onLoad() {
    // cần Sprite/UIImage trên node (hoặc node con) để nhìn thấy tay
    if (!this.getComponent(UIRenderer) && this.node.getComponentsInChildren(UIRenderer).length === 0) {
      console.warn('[HandTapFight] Node chưa có Sprite/UIRenderer -> tay sẽ không hiện.');
    }
    this._op = this.getComponent(UIOpacity) || this.addComponent(UIOpacity);
    this._op.opacity = 0;
  }

  onEnable() { if (this.autoShow) this.showLater(); }
  onDisable() { this.hide(); }

  /** Gọi ngay frame sau (an toàn khi vừa bật active cho nút) */
  public showLater() { this.scheduleOnce(() => this.show(), 0); }

  /** Hiện tay và bắt đầu nhún “tap” */
  public show() {
    const btn = this.targetButton;
    if (!btn || !btn.isValid || !btn.activeInHierarchy) return;

    // chuyển tay vào overlay để luôn trên cùng
    const overlay = this.overlayParent ?? this.node.parent;
    if (overlay && this.node.parent !== overlay) this.node.setParent(overlay, true);
    // hand là child cuối của overlay
    const p = this.node.parent; if (p) this.node.setSiblingIndex(p.children.length - 1);
    // overlay cũng là child cuối của Canvas
    const canvas = this.node.scene?.getChildByName('Canvas');
    if (canvas && overlay && overlay.parent === canvas) overlay.setSiblingIndex(canvas.children.length - 1);

    // đồng bộ layer theo nút (thường là UI_2D)
    this._setLayerRecursive(this.node, btn.layer);

    // đặt world position = tâm nút + offset
    const uiBtn = btn.getComponent(UITransform);
    const center = new Vec3();
    if (uiBtn) uiBtn.convertToWorldSpaceAR(Vec3.ZERO, center);
    else center.set(btn.worldPosition);

    const world = center.add(this.offsetFromButton);
    this.node.setWorldPosition(world);

    // bật & chạy loop “tap”
    this.node.active = true;
    this._op.opacity = 255;
    this._stopLoop();

    const down = new Vec3(this.pressOffset.x, this.pressOffset.y, 0);
    const up   = new Vec3(-down.x, -down.y, 0);

    this._loop = tween(this.node)
      .delay(this.pauseDuration)
      .by(this.pressDuration, { position: down, scale: new Vec3(this.pressScale, this.pressScale, 1) })
      .by(this.pressDuration, { position: up,   scale: new Vec3(1, 1, 1) })
      .union()
      .repeatForever()
      .start() as Tween<Node>;

    // ẩn tay khi bấm nút
    if (!this._listening) {
      const b = btn.getComponent(Button);
      if (b) btn.on(Button.EventType.CLICK, this._onPressed, this);
      else   btn.on(Node.EventType.TOUCH_END, this._onPressed, this);
      this._listening = true;
    }
  }

  /** Ẩn tay & dừng tween */
  public hide() {
    this._op.opacity = 0;
    this._stopLoop();
    if (this._listening && this.targetButton?.isValid) {
      const btn = this.targetButton.getComponent(Button);
      if (btn) this.targetButton.off(Button.EventType.CLICK, this._onPressed, this);
      else     this.targetButton.off(Node.EventType.TOUCH_END, this._onPressed, this);
    }
    this._listening = false;
  }

  private _onPressed() { this.hide(); }
  private _stopLoop() { this._loop?.stop(); this._loop = undefined; }
  private _setLayerRecursive(n: Node, layer: number) {
    n.layer = layer;
    for (const c of n.children) this._setLayerRecursive(c, layer);
  }
}
