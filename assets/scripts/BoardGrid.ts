// assets/scripts/BoardGrid.ts
import { _decorator, Component, Node, Vec3, Mat4 } from 'cc';
const { ccclass, property, executionOrder } = _decorator;

@ccclass('BoardGrid')
@executionOrder(-1000) // chạy sớm để sẵn sàng trước các item tự đăng ký
export class BoardGrid extends Component {
  @property({ tooltip: 'Số cột' }) cols = 8;
  @property({ tooltip: 'Số hàng' }) rows = 8;
  @property({ tooltip: 'Chiều rộng mỗi ô' }) cellW = 100;
  @property({ tooltip: 'Chiều cao mỗi ô' }) cellH = 100;

  @property({
    tooltip: 'Tọa độ local của tâm ô (0,0) trên node Board (ví dụ (0,0,0))'
  })
  origin = new Vec3(0, 0, 0);

  @property({ tooltip: 'Layer chứa các item (Flower, v.v...)' })
  contentLayer: Node | null = null;

  // occupancy[y][x] = Node | null
  public occupancy: (Node | null)[][] = [];

  private _wm = new Mat4();
  private _w2l = new Mat4();

  onLoad() {
    // khởi tạo occupancy rỗng
    this.occupancy.length = 0;
    for (let y = 0; y < this.rows; y++) {
      const row: (Node | null)[] = new Array(this.cols).fill(null);
      this.occupancy.push(row);
    }
  }

  start() {
    // Quét các con có GridItem và đăng ký vào lưới + snap về tâm ô
    this.bakeExistingChildren(true);
  }

  // ======= Chuyển đổi toạ độ =======
  private worldToLocal(world: Vec3): Vec3 {
    this.node.getWorldMatrix(this._wm);
    Mat4.invert(this._w2l, this._wm);
    const out = new Vec3();
    Vec3.transformMat4(out, world, this._w2l);
    return out;
  }

  private localToWorld(local: Vec3): Vec3 {
    this.node.getWorldMatrix(this._wm);
    const out = new Vec3();
    Vec3.transformMat4(out, local, this._wm);
    return out;
  }

  private localToCell(local: Vec3) {
    const lx = local.x - this.origin.x;
    const ly = local.y - this.origin.y;
    // làm tròn về ô gần nhất để "tâm" sát nhất
    const cx = Math.round(lx / this.cellW);
    const cy = Math.round(ly / this.cellH);
    return { x: cx, y: cy };
  }

  private cellToLocal(x: number, y: number): Vec3 {
    return new Vec3(
      this.origin.x + x * this.cellW,
      this.origin.y + y * this.cellH,
      0
    );
  }

  private inBounds(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  // ======= API chính =======
  registerAtWorld(node: Node, snapToCenter = true): boolean {
    const local = this.worldToLocal(node.worldPosition);
    const { x, y } = this.localToCell(local);

    if (!this.inBounds(x, y)) {
      console.warn(`[BoardGrid] ${node.name} out of bounds @ (${x},${y})`);
      return false;
    }

    // nếu đã có node khác chiếm ô
    const occupied = this.occupancy[y][x];
    if (occupied && occupied !== node) {
      console.warn(
        `[BoardGrid] Ô (${x},${y}) đã có ${occupied.name}, bỏ qua ${node.name}`
      );
      return false;
    }

    this.occupancy[y][x] = node;

    if (snapToCenter) {
      const worldCenter = this.localToWorld(this.cellToLocal(x, y));
      node.setWorldPosition(worldCenter);
    }

    // nếu có GridItem thì ghi lại toạ độ ô
    const gi = node.getComponent('GridItem') as any;
    if (gi && typeof gi.setCell === 'function') {
      gi.setCell(x, y);
    }

    return true;
    }

  unregister(node: Node) {
    // tìm và xoá node khỏi occupancy
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (this.occupancy[y][x] === node) {
          this.occupancy[y][x] = null;
          return;
        }
      }
    }
  }

  bakeExistingChildren(snap = true) {
    const layer = this.contentLayer ?? this.node;
    for (const child of layer.children) {
      // chỉ đăng ký các node có gắn GridItem (hoặc bạn đổi điều kiện tuỳ ý)
      const hasGridItem = !!child.getComponent('GridItem');
      if (hasGridItem) this.registerAtWorld(child, snap);
    }
  }
}
