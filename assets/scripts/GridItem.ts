// assets/scripts/GridItem.ts
import { _decorator, Component } from 'cc';
import { BoardGrid } from './BoardGrid';
const { ccclass, property } = _decorator;

@ccclass('GridItem')
export class GridItem extends Component {
  @property(BoardGrid)
  board: BoardGrid | null = null;

  @property({ tooltip: 'Tự snap về tâm ô khi đăng ký' })
  snapOnRegister = true;

  // toạ độ ô đã được board set lại
  public cellX = -1;
  public cellY = -1;

  setCell(x: number, y: number) {
    this.cellX = x;
    this.cellY = y;
  }

  onEnable() {
    // Nếu muốn tự đăng ký cả khi spawn động
    if (this.board) {
      this.board.registerAtWorld(this.node, this.snapOnRegister);
    }
  }

  onDisable() {
    this.board?.unregister(this.node);
  }
}
