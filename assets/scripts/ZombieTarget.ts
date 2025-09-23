// assets/scripts/ZombieTarget.ts
import { _decorator, Component, Node, Vec3 } from "cc";
import { sp } from "cc";
import { HitFxSprite } from "./HitPointCircleFx";
const { ccclass, property } = _decorator;

@ccclass("ZombieTarget")
export class ZombieTarget extends Component {
  static registry = new Set<ZombieTarget>();
  static nextSpawnId = 1;

  @property hp = 50;
  @property maxHp = 50;

  @property({
    type: Node,
    tooltip: "Điểm trúng đạn cố định (child). Trống = tâm",
  })
  hitPoint: Node | null = null;

  // ----- FX trúng đạn (Spine) -----
  @property({
    type: sp.Skeleton,
    tooltip: "Spine gắn ở HitPoint (để trống sẽ tự tìm trên hitPoint)",
  })
  hitFxSkel: sp.Skeleton | null = null;

  @property({
    tooltip: 'Tên animation khi trúng đạn (ví dụ: "hit", "explode")',
  })
  hitFxAnim: string = "hit";

  @property({
    tooltip: "Anim idle sau khi nổ (trống = ẩn node FX sau khi phát xong)",
  })
  hitFxIdle: string = "";

  @property({ tooltip: "Delay huỷ zombie sau khi chết (giây) để kịp xem FX" })
  destroyDelayOnDeath = 0.2;
  // ---------------------------------

  isDead = false;
  spawnId = 0;

  private _tmp = new Vec3();

  onLoad() {
    // tìm sẵn skeleton trên HitPoint nếu chưa kéo vào
    if (!this.hitFxSkel && this.hitPoint) {
      this.hitFxSkel =
        this.hitPoint.getComponentInChildren(sp.Skeleton) || null;
    }
    // if (!this.hitFxSprite && this.hitPoint) {
    //   this.hitFxSprite =
    //     this.hitPoint.getComponentInChildren(HitFxSprite) || null;
    // }
  }

  onEnable() {
    ZombieTarget.registry.add(this);
    if (this.spawnId === 0) this.spawnId = ZombieTarget.nextSpawnId++;
    this._emitHpChanged();
  }

  onDisable() {
    ZombieTarget.registry.delete(this);
  }

  takeDamage(dmg: number) {
    if (this.isDead) return;

    // phát FX nổ ngay lúc dính đạn
    this.playHitFx();

    this.hp = Math.max(0, this.hp - Math.max(0, dmg));
    if (this.hp <= 0) {
      this.isDead = true;
      this._emitHpChanged(true);

      // đợi 1 nhịp ngắn cho FX rồi mới destroy
      this.scheduleOnce(() => {
        if (this.node && this.node.isValid) this.node.destroy();
      }, Math.max(0, this.destroyDelayOnDeath));
      return;
    }
    this._emitHpChanged();
  }

  /** Phát FX tại HitPoint (Spine) */
  playHitFx() {
    const sk =
      this.hitFxSkel ||
      (this.hitPoint ? this.hitPoint.getComponent(sp.Skeleton) : null);
    if (!sk) return;

    sk.node.active = true;
    // đưa FX lên trên các child khác của zombie để khỏi bị che
    try {
      sk.node.setSiblingIndex(sk.node.parent!.children.length - 1);
    } catch {}

    sk.setAnimation(0, this.hitFxAnim || "hit", false);
    if (this.hitFxIdle && this.hitFxIdle.length > 0) {
      sk.addAnimation(0, this.hitFxIdle, true, 0);
    } else {
      // không có idle thì ẩn node sau khi phát xong
      sk.setCompleteListener(() => {
        sk.node.active = false;
        sk.setCompleteListener(null);
      });
    }
  }

  /** Vị trí world của HitPoint (đạn dùng để đuổi theo) */
  getHitWorldPos(out: Vec3): Vec3 {
    const n = this.hitPoint ?? this.node;
    out.set(n.worldPosition);
    return out;
  }

  private _emitHpChanged(dead = false) {
    this.node.emit("hp-changed", { hp: this.hp, maxHp: this.maxHp, dead });
  }

  static getAll(): ZombieTarget[] {
    return Array.from(ZombieTarget.registry);
  }
}
