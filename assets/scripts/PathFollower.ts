// assets/scripts/PathFollower.ts
import { _decorator, Component, Node, Vec3, UITransform, Enum } from 'cc';
const { ccclass, property } = _decorator;

// Chế độ lật sprite
const FlipMode = Enum({
  None: 0,             // không lật
  AutoByDirectionX: 1, // dx<0 lật trái, dx>0 mặt phải
  Only_P3_to_P4: 2,    // chỉ lật khi đi P3 -> P4
});

@ccclass('PathFollower')
export class PathFollower extends Component {
  @property(Node) pathRoot: Node | null = null;

  @property({ tooltip: 'Tốc độ px/giây' })
  baseSpeed = 120;

  @property({ tooltip: 'Lặp lại từ đầu khi hết mốc' })
  loop = false;

  @property({ tooltip: 'Tới cuối thì quay đầu lại' })
  pingPong = false;

  @property({ type: FlipMode, tooltip: 'Cách lật sprite khi di chuyển' })
  flipMode = FlipMode.Only_P3_to_P4;

  // --- runtime ---
  private _pts: Vec3[] = [];
  private _seg = 0;    // đang chạy đoạn pts[_seg] -> pts[_seg+1]
  private _dir = 1;    // 1 tiến, -1 lùi (cho pingPong)
  private _t = 0;
  private _inited = false;

  // scale gốc để lật mà không méo
  private _baseScale = new Vec3(1, 1, 1);

  onEnable() { this._initIfNeeded(); }
  start()    { this._initIfNeeded(); }

  /** Có thể gán Path "trễ" sau khi spawn */
  public setPath(path: Node) {
    this.pathRoot = path;
    this._inited = false;
    this._initIfNeeded();
  }

  private _initIfNeeded() {
    if (this._inited || !this.node.parent || !this.pathRoot) return;

    const ut = this.node.parent.getComponent(UITransform);
    if (!ut) return;

    // lưu scale gốc (giữ nguyên độ lớn khi flip)
    this._baseScale.set(this.node.scale);
    if (this._baseScale.x === 0) this._baseScale.x = 1;

    // gom mốc: world -> local(parent zombie)
    this._pts.length = 0;
    const tmp = new Vec3();
    const kids = this.pathRoot.children.slice()
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    for (const k of kids) {
      ut.convertToNodeSpaceAR(k.worldPosition, tmp);
      this._pts.push(tmp.clone());
    }
    if (this._pts.length < 2) {
      console.warn('[PathFollower] Cần >= 2 mốc trong Path');
      return;
    }

    this.node.setPosition(this._pts[0]);
    this._seg = 0; this._dir = 1; this._t = 0;
    this._applyFlipForCurrentSegment();  // đặt hướng ngay từ đầu
    this._inited = true;
  }

  update(dt: number) {
    if (!this._inited) { this._initIfNeeded(); return; }

    const a = this._pts[this._seg];
    const b = this._pts[this._seg + 1];

    const segLen = Vec3.distance(a, b) || 1;
    const spd = Math.max(0.0001, this.baseSpeed);
    this._t += spd * dt / segLen;

    if (this._t >= 1) {
      // chạm mốc -> sang đoạn kế
      this.node.setPosition(b);

      if (this._dir > 0) {
        if (this._seg + 1 >= this._pts.length - 1) {
          if (this.pingPong) this._dir = -1;
          else if (this.loop) this._seg = -1;
          else { this.enabled = false; return; }
        }
        this._seg += this._dir;
      } else {
        if (this._seg <= 0) {
          if (this.pingPong) this._dir = 1;
          else if (this.loop) this._seg = this._pts.length - 1;
          else { this.enabled = false; return; }
        }
        this._seg += this._dir;
      }

      this._t = 0;
      this._applyFlipForCurrentSegment();
      return;
    }

    // nội suy tuyến tính
    this.node.setPosition(
      a.x + (b.x - a.x) * this._t,
      a.y + (b.y - a.y) * this._t,
      0
    );
  }

  /** Lật sprite theo chế độ đã chọn, KHÔNG thay đổi độ lớn scale */
  private _applyFlipForCurrentSegment() {
    if (this.flipMode === FlipMode.None) {
      this.node.setScale(Math.abs(this._baseScale.x), this._baseScale.y, this._baseScale.z);
      return;
    }

    if (this.flipMode === FlipMode.AutoByDirectionX) {
      const a = this._pts[this._seg], b = this._pts[this._seg + 1];
      const dx = (b.x - a.x) * this._dir;   // hướng thật sự theo X
      const left = dx < 0;
      this.node.setScale(left ? -Math.abs(this._baseScale.x) : Math.abs(this._baseScale.x),
                         this._baseScale.y, this._baseScale.z);
      return;
    }

    // Only_P3_to_P4: chỉ lật khi đi từ P3 -> P4 theo chiều tiến
    // Sau khi sort tên, P1=0, P2=1, P3=2, P4=3
    const from = this._seg, to = this._seg + 1;
    if (this._dir > 0 && from === 2 && to === 3) {
      this.node.setScale(-Math.abs(this._baseScale.x), this._baseScale.y, this._baseScale.z);
    } else {
      this.node.setScale(Math.abs(this._baseScale.x), this._baseScale.y, this._baseScale.z);
    }
  }
}
