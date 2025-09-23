// assets/scripts/ZombieTypedSpawner.ts
import {
  _decorator,
  Component,
  Node,
  instantiate,
  Vec3,
  UITransform,
} from "cc";
import { PathFollower } from "./PathFollower";
const { ccclass, property } = _decorator;

export enum ZombieType {
  Zombie1 = 1,
  Zombie2 = 2,
  Zombie3 = 3,
}

@ccclass("ZombieTypedSpawner")
export class ZombieTypedSpawner extends Component {
  @property(Node) pathRoot: Node | null = null;

  // 3 NODE TEMPLATE trong scene (đặt inactive). KHÔNG kéo node cha chứa nhiều con!
  @property(Node) zombie1Template: Node | null = null;
  @property(Node) zombie2Template: Node | null = null;
  @property(Node) zombie3Template: Node | null = null;

  // tốc độ theo loại + jitter
  @property({ tooltip: "Tốc độ zombie1 (px/s)" }) speed1 = 20;
  @property({ tooltip: "Tốc độ zombie2 (px/s)" }) speed2 = 15;
  @property({ tooltip: "Tốc độ zombie3 (px/s)" }) speed3 = 10;
  @property({ tooltip: "Dao động tốc độ ±%" }) speedJitterPct = 0.0;

  @property({ tooltip: "Đẩy lùi vị trí khởi đầu dọc hướng P1→P2 (px)" })
  startOffset = 30;

  onLoad() {
    // đảm bảo template không tự chạy
    if (this.zombie1Template) this.zombie1Template.active = false;
    if (this.zombie2Template) this.zombie2Template.active = false;
    if (this.zombie3Template) this.zombie3Template.active = false;
  }

  start() {
    // this.spawnType(ZombieType.Zombie1)
    // const timer = setTimeout(()=>{
    //   console.log("spawn 2")
    //   this.spawnType(ZombieType.Zombie2)
    // }, 1000)
    // setTimeout(()=>{
    //   console.log("spawn 3")
    //   this.spawnType(ZombieType.Zombie1)
    // }, 1400)
  }
  // ---------- API bạn sẽ gọi ----------
  /** Spawn theo số: 1 | 2 | 3 */
  public spawnType(kind: ZombieType) {
    if (!this.pathRoot) {
      console.warn("[ZombieTypedSpawner] pathRoot chưa set");
      return null;
    }
    const tpl = this._getTemplate(kind);
    const spd = this._getSpeed(kind);
    if (!tpl) {
      console.warn("[ZombieTypedSpawner] Thiếu template cho loại", kind);
      return null;
    }
    return this._spawnFromTemplate(tpl, spd); // <- TRẢ VỀ
  }

  /** Dùng cho Button OnClick (CustomEventData là chuỗi '1' | '2' | '3') */
  public spawnTypeString(kindStr: string) {
    const k = (kindStr || "").trim().toLowerCase();
    if (k === "1" || k === "z1" || k === "zombie1" || k === "small")
      this.spawnType(1);
    else if (k === "2" || k === "z2" || k === "zombie2" || k === "medium")
      this.spawnType(2);
    else if (k === "3" || k === "z3" || k === "zombie3" || k === "tank")
      this.spawnType(3);
    else console.warn("[ZombieTypedSpawner] kind không hợp lệ:", kindStr);
  }

  /** Nút nhanh không tham số (nếu bạn muốn bắt 3 nút riêng) */
  public spawn1Button() {
    this.spawnType(1);
  }
  public spawn2Button() {
    this.spawnType(2);
  }
  public spawn3Button() {
    this.spawnType(3);
  }

  // ---------- core ----------
  private _spawnFromTemplate(tpl: Node, speed: number): Node {
    const parent = this.node.parent ?? this.node;
    const z = instantiate(tpl);
    parent.addChild(z);
    z.active = true;
    z.angle = 0;

    const pf = z.getComponent(PathFollower) ?? z.addComponent(PathFollower);
    pf.setPath(this.pathRoot!);
    const jitter = 1 + (Math.random() * 2 - 1) * this.speedJitterPct;
    pf.baseSpeed = Math.max(0.0001, speed) * jitter;

    const pos = this._calcStartPos(parent);
    if (pos) z.setPosition(pos);

    console.log("[Spawner] spawned", z.name, "speed=", pf.baseSpeed.toFixed(1));
    return z; // <-- NEW
  }

  private _getTemplate(kind: ZombieType): Node | null {
    if (kind === ZombieType.Zombie1) return this.zombie1Template;
    if (kind === ZombieType.Zombie2) return this.zombie2Template;
    if (kind === ZombieType.Zombie3) return this.zombie3Template;
    return null;
  }

  private _getSpeed(kind: number): number {
    if (kind === ZombieType.Zombie1) return this.speed1;
    if (kind === ZombieType.Zombie2) return this.speed2;
    if (kind === ZombieType.Zombie3) return this.speed3;
    return this.speed2;
  }

  private _calcStartPos(parent: Node): Vec3 | null {
    if (!this.pathRoot) return null;
    const ut = parent.getComponent(UITransform);
    if (!ut) return null;

    const kids = this.pathRoot.children
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true })
      );
    if (kids.length < 2) return null;

    const p0 = new Vec3(),
      p1 = new Vec3();
    ut.convertToNodeSpaceAR(kids[0].worldPosition, p0);
    ut.convertToNodeSpaceAR(kids[1].worldPosition, p1);

    const dir = new Vec3(p1.x - p0.x, p1.y - p0.y, 0);
    const len = Math.hypot(dir.x, dir.y) || 1;
    dir.x /= len;
    dir.y /= len;

    return new Vec3(
      p0.x - dir.x * this.startOffset,
      p0.y - dir.y * this.startOffset,
      0
    );
  }
}
