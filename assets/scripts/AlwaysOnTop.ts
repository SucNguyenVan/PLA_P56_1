// assets/scripts/AlwaysOnTop.ts
import { _decorator, Component, Node } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('AlwaysOnTop')
export class AlwaysOnTop extends Component {
  @property({ type: Node, tooltip: 'Parent trong đó cần đứng cuối. Bỏ trống = parent hiện tại' })
  within: Node | null = null;

  onEnable() { this._bring(); }
  update() { this._bring(); } // nhẹ, chỉ chỉnh khi không ở cuối

  private _bring() {
    const p = this.within ?? this.node.parent;
    if (!p) return;
    const last = p.children.length - 1;
    if (this.node.getSiblingIndex() !== last) {
      this.node.setSiblingIndex(last);
    }
    // nếu p là Canvas/UI, đảm bảo UI cũng là child cuối của Canvas
    const canvas = this.node.scene?.getChildByName('Canvas');
    if (canvas && p.parent === canvas) {
      p.setSiblingIndex(canvas.children.length - 1);
    }
  }
}
