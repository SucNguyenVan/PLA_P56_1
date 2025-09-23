// assets/scripts/ZombieTarget.ts
import { _decorator, Component, Node, Vec3 } from 'cc';
import { sp } from 'cc';
import { FrameExplosion } from './FrameExplosion';   // <-- ĐÚNG: FX frame-by-frame
const { ccclass, property } = _decorator;

@ccclass('ZombieTarget')
export class ZombieTarget extends Component {
  static registry = new Set<ZombieTarget>();
  static nextSpawnId = 1;

  @property hp = 50;
  @property maxHp = 50;

  @property({ type: Node, tooltip: 'Điểm trúng đạn (child). Trống = chính node zombie' })
  hitPoint: Node | null = null;

  // ======= FX frame-by-frame (ưu tiên nếu có) =======
  @property({ type: FrameExplosion, tooltip: 'FX frame-by-frame đặt dưới HitPoint' })
  hitFxFrames: FrameExplosion | null = null;

  @property({ tooltip: 'Ưu tiên dùng frame-by-frame nếu có' })
  preferFrameFxFirst = true;

  // ======= FX Spine (fallback nếu không có frames) =======
  @property({ type: sp.Skeleton, tooltip: 'Spine ở HitPoint (sẽ tự tìm nếu để trống)' })
  hitFxSkel: sp.Skeleton | null = null;

  @property({ tooltip: 'Tên anim khi trúng (vd: "hit" hoặc "explode")' })
  hitFxAnim: string = 'hit';

  @property({ tooltip: 'Anim idle sau khi nổ (trống = ẩn node FX sau khi phát xong)' })
  hitFxIdle: string = '';

  @property({ tooltip: 'Delay huỷ zombie sau khi chết (giây) để kịp xem FX' })
  destroyDelayOnDeath = 0.2;

  // ======= runtime =======
  isDead = false;
  spawnId = 0;
  private _tmp = new Vec3();

  onLoad() {
    // Tìm sẵn FX trong con của hitPoint nếu chưa kéo vào
    if (this.hitPoint) {
      if (!this.hitFxFrames) {
        this.hitFxFrames = this.hitPoint.getComponentInChildren(FrameExplosion) || null;
      }
      if (!this.hitFxSkel) {
        this.hitFxSkel = this.hitPoint.getComponentInChildren(sp.Skeleton) || null;
      }
    }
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

    // PHÁT HIỆU ỨNG NỔ NGAY LÚC DÍNH ĐẠN
    this.playHitFx();

    this.hp = Math.max(0, this.hp - Math.max(0, dmg));
    if (this.hp <= 0) {
      this.isDead = true;
      this._emitHpChanged(true);

      // Đợi 1 nhịp ngắn cho người chơi kịp thấy FX rồi mới destroy
      this.scheduleOnce(() => {
        if (this.node && this.node.isValid) this.node.destroy();
      }, Math.max(0, this.destroyDelayOnDeath));
      return;
    }
    this._emitHpChanged();
  }

  /** Phát FX tại HitPoint: ưu tiên FrameExplosion, không có thì dùng Spine */
  playHitFx() {
    const useFramesFirst = this.preferFrameFxFirst;
    const hadFrames = this._tryPlayFrames();
    if (useFramesFirst && hadFrames) return;
    if (!useFramesFirst && this._tryPlaySpine()) return;
    // Nếu ưu tiên frames mà không có, thử spine:
    if (useFramesFirst) this._tryPlaySpine();
  }

  private _tryPlayFrames(): boolean {
    const fx = this.hitFxFrames || (this.hitPoint ? this.hitPoint.getComponentInChildren(FrameExplosion) : null);
    if (!fx) return false;
    try { fx.node.setSiblingIndex(fx.node.parent!.children.length - 1); } catch {}
    fx.play();
    return true;
  }

  private _tryPlaySpine(): boolean {
    const sk = this.hitFxSkel || (this.hitPoint ? this.hitPoint.getComponentInChildren(sp.Skeleton) : null);
    if (!sk) return false;

    sk.node.active = true;
    try { sk.node.setSiblingIndex(sk.node.parent!.children.length - 1); } catch {}

    sk.setAnimation(0, this.hitFxAnim || 'hit', false);
    if (this.hitFxIdle && this.hitFxIdle.length > 0) {
      sk.addAnimation(0, this.hitFxIdle, true, 0);
    } else {
      sk.setCompleteListener(() => {
        sk.node.active = false;
        sk.setCompleteListener(null);
      });
    }
    return true;
  }

  /** Vị trí world của HitPoint (đạn dùng để đuổi theo) */
  getHitWorldPos(out: Vec3): Vec3 {
    const n = this.hitPoint ?? this.node;
    out.set(n.worldPosition);
    return out;
  }

  private _emitHpChanged(dead = false) {
    this.node.emit('hp-changed', { hp: this.hp, maxHp: this.maxHp, dead });
  }

  static getAll(): ZombieTarget[] {
    return Array.from(ZombieTarget.registry);
  }
}
