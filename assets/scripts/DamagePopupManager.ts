// assets/scripts/DamagePopupManager.ts
import { _decorator, Component, Node, UITransform, instantiate, Color, Vec3 } from 'cc';
import { DamagePopup } from './DamagePopup';
const { ccclass, property } = _decorator;

@ccclass('DamagePopupManager')
export class DamagePopupManager extends Component {
  /** Singleton để chỗ khác gọi nhanh: DamagePopupManager.spawn(...) */
  static I: DamagePopupManager | null = null;

  @property({ type: Node, tooltip: 'Layer để hiển thị popup (vd: Canvas/Effects)' })
  layer: Node | null = null;

  @property({ type: Node, tooltip: 'Template label (inactive) có Label + UIOpacity' })
  template: Node | null = null;

  @property({ tooltip: 'Số lượng giữ trong pool' }) preload = 12;

  private _ui!: UITransform;
  private _pool: Node[] = [];

  onLoad() {
    DamagePopupManager.I = this;
  }

  start() {
    if (!this.layer || !this.template) {
      console.warn('[DamagePopupManager] Chưa gán layer/template');
      return;
    }
    this._ui = this.layer.getComponent(UITransform)!;
    this.template.active = false;

    // làm đầy pool
    for (let i = 0; i < this.preload; i++) this._pool.push(this._createOne());
  }

  onDestroy() {
    if (DamagePopupManager.I === this) DamagePopupManager.I = null;
  }

  private _createOne(): Node {
    const n = instantiate(this.template!);
    n.active = false;
    this.layer!.addChild(n);
    return n;
  }

  private _get(): Node {
    return this._pool.pop() ?? this._createOne();
  }

  private _recycle = (n: Node) => {
    if (!n || !n.isValid) return;
    n.active = false;
    this._pool.push(n);
  };

  /** API instance */
  show(worldPos: Vec3, amount: number, color?: Color) {
    if (!this.layer || !this.template) return;
    const n = this._get();
    const dp = n.getComponent(DamagePopup) || n.addComponent(DamagePopup);
    dp.play(amount, this._ui, worldPos, color, () => this._recycle(n));
  }

  /** API static tiện gọi ở khắp nơi */
  static spawn(worldPos: Vec3, amount: number, color?: Color) {
    DamagePopupManager.I?.show(worldPos, amount, color);
  }
}
