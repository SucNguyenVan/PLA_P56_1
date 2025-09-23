// assets/scripts/ZombieTarget.ts
import { _decorator, Component, Node, Vec3, instantiate, UITransform, Color } from 'cc';
import { sp } from 'cc';
import { FrameExplosion } from './FrameExplosion';
import { DamagePopup } from './DamagePopup';   // << thêm import

const { ccclass, property } = _decorator;

@ccclass('ZombieTarget')
export class ZombieTarget extends Component {
  static registry = new Set<ZombieTarget>();
  static nextSpawnId = 1;

  @property hp = 50;
  @property maxHp = 50;

  @property({ type: Node, tooltip: 'Điểm trúng đạn (child). Trống = chính node zombie' })
  hitPoint: Node | null = null;

  // ====== THÊM: cấu hình popup số máu ======
  @property({ type: Node, tooltip: 'Template DamagePopup (đặt INACTIVE trong Canvas/Templates)' })
  damagePopupTemplate: Node | null = null;

  @property({ type: Node, tooltip: 'Layer UI để add popup (thường: Canvas/Effects)' })
  effectsLayer: Node | null = null;

  @property({ type: Node, tooltip: 'Node thanh HP (container hoặc BG). Để trống sẽ dùng HitPoint.' })
  hpBarNode: Node | null = null;

  @property({ tooltip: 'Đẩy popup lên cao thêm (px) so với mép trên HP bar' })
  popupYOffset = 10;

  @property({ tooltip: 'Màu chữ sát thương (bỏ trống = dùng màu mặc định của prefab)' })
  damageColor?: Color;
  // ========================================

  // ======= FX frame-by-frame (ưu tiên nếu có) =======
  @property({ type: FrameExplosion, tooltip: 'FX frame-by-frame đặt dưới HitPoint' })
  hitFxFrames: FrameExplosion | null = null;

  @property({ tooltip: 'Ưu tiên dùng frame-by-frame nếu có' })
  preferFrameFxFirst = true;

  // ======= FX Spine (fallback) =======
  @property({ type: sp.Skeleton, tooltip: 'Spine ở HitPoint (sẽ tự tìm nếu để trống)' })
  hitFxSkel: sp.Skeleton | null = null;

  @property({ tooltip: 'Tên anim khi trúng (vd: "hit" hoặc "explode")' })
  hitFxAnim: string = 'hit';

  @property({ tooltip: 'Anim idle sau khi nổ (trống = ẩn node FX sau khi phát xong)' })
  hitFxIdle: string = '';

  @property({ tooltip: 'Delay huỷ zombie sau khi chết (giây) để kịp xem FX' })
  destroyDelayOnDeath = 0.2;

  isDead = false;
  spawnId = 0;
  private _tmp = new Vec3();

  onLoad() {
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

    // 1) FX nổ
    this.playHitFx();

    // 2) Trừ HP
    this.hp = Math.max(0, this.hp - Math.max(0, dmg));

    // 3) Popup số máu (luôn hiển thị khi có template/layer)
    this._showDamageNumber(dmg);

    if (this.hp <= 0) {
      this.isDead = true;
      this._emitHpChanged(true);
      this.scheduleOnce(() => {
        if (this.node && this.node.isValid) this.node.destroy();
      }, Math.max(0, this.destroyDelayOnDeath));
      return;
    }
    this._emitHpChanged();
  }

  // ===== Popup số máu bay lên từ mép trên HP bar =====
  private _showDamageNumber(amount: number) {
    if (!this.damagePopupTemplate || !this.damagePopupTemplate.isValid) return;

    // Lấy layer UI (Canvas/Effects). Nếu chưa kéo, tự tìm theo tên.
    const effects = this.effectsLayer
      ?? this.node.scene?.getChildByName('Canvas')?.getChildByName('Effects')
      ?? null;
    if (!effects) return;

    const ui = effects.getComponent(UITransform);
    if (!ui) return;

    // Tính vị trí world ở MÉP TRÊN của HP bar (nếu có), fallback = HitPoint
    const world = new Vec3();

    if (this.hpBarNode) {
      const ut = this.hpBarNode.getComponent(UITransform);
      if (ut) {
        // điểm local ngay mép trên + offset
        const localTop = new Vec3(0, ut.height / 2 + this.popupYOffset, 0);
        ut.convertToWorldSpaceAR(localTop, world);
      } else {
        // không có UITransform, lấy tâm + offset
        world.set(this.hpBarNode.worldPosition);
        world.y += this.popupYOffset;
      }
    } else {
      // không cấu hình hpBar → dùng HitPoint (hoặc node zombie)
      const n = this.hitPoint ?? this.node;
      world.set(n.worldPosition);
      world.y += this.popupYOffset;
    }

    // Tạo popup và play
    const n = instantiate(this.damagePopupTemplate);
    effects.addChild(n);
    n.active = true;

    const comp = n.getComponent(DamagePopup);
    if (comp) {
      // DamagePopup.play(amount, layerUI, worldPos, color?)
      comp.play(amount, ui, world, this.damageColor);
    }
  }
  // ===================================================

  /** Phát FX tại HitPoint: ưu tiên FrameExplosion, không có thì dùng Spine */
  playHitFx() {
    const useFramesFirst = this.preferFrameFxFirst;
    const hadFrames = this._tryPlayFrames();
    if (useFramesFirst && hadFrames) return;
    if (!useFramesFirst && this._tryPlaySpine()) return;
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

  static getAll(): ZombieTarget[] { return Array.from(ZombieTarget.registry); }
}
