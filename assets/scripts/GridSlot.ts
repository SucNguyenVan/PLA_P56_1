// assets/scripts/GridSlot.ts
import { _decorator, Component, Node } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('GridSlot')
export class GridSlot extends Component {
  /** Flower đang chiếm slot (nếu có) */
  occupant: Node | null = null;

  /** Highlight (tuỳ chọn): kéo 1 node (ví dụ sprite viền) vào đây */
  @property(Node) highlight: Node | null = null;

  setHighlight(on: boolean) {
    if (this.highlight) this.highlight.active = !!on;
  }
}
