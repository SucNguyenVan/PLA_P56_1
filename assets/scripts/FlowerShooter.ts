// assets/scripts/FlowerShooter.ts
// Cocos Creator 3.x — Bắn từ muzzle, đạn đuổi hitPoint, chọn ZOMBIE GẦN NHẤT
// + Phát âm thanh bình thường bằng AudioSource.play() (KHÔNG dùng playOneShot)
import { _decorator, Component, Node, Vec3, instantiate, AudioSource, AudioClip } from 'cc';
import { FlowerSpineMulti } from './FlowerSpineMulti';
import { ZombieTarget } from './ZombieTarget';
import { Projectile } from './Projectile';

const { ccclass, property } = _decorator;

@ccclass('FlowerShooter')
export class FlowerShooter extends Component {
  // Flower (để biết level & play anim)
  @property(FlowerSpineMulti)
  flower: FlowerSpineMulti | null = null;

  // Thiết lập bắn
  @property({ tooltip: 'Bán kính phát hiện zombie (px)' })
  radius = 220;

  @property({ tooltip: 'Khoảng cách giữa 2 phát bắn (giây)' })
  fireInterval = 1.5;

  @property({ tooltip: 'Tốc độ đạn (px/s)' })
  projectileSpeed = 600;

  // Đạn theo cấp
  @property({ type: [Node], tooltip: 'Template đạn cho Level 1..5 (node INACTIVE)' })
  projectileTemplates: Node[] = [];

  @property({ type: [Number], tooltip: 'Sát thương theo Level 1..5' })
  damageByLevel: number[] = [10, 15, 22, 30, 40];

  // Điểm xuất phát & nơi chứa đạn
  @property({ type: Node, tooltip: 'Điểm xuất phát đạn (child). Trống = vị trí Flower' })
  muzzle: Node | null = null;

  @property({ type: Node, tooltip: 'Node cha chứa các viên đạn đang bay (vd: Canvas/Projectiles)' })
  projectileParent: Node | null = null;

  // === SFX bắn (PHÁT THƯỜNG, KHÔNG oneShot) ===
  @property({ type: [AudioClip], tooltip: 'SFX bắn theo Level 1..5 (nếu trống dùng defaultShootSfx)' })
  shootSfxByLevel: AudioClip[] = [];

  @property({ type: AudioClip, tooltip: 'SFX mặc định nếu level không có clip riêng' })
  defaultShootSfx: AudioClip | null = null;

  @property({ type: AudioSource, tooltip: 'AudioSource để phát. Trống: tự add trên node này' })
  audioSource: AudioSource | null = null;

  @property({ tooltip: 'Âm lượng cơ bản (0..1) khi bắn' })
  sfxVolume = 1.0;

  @property({ tooltip: 'Dao động âm lượng ± theo tỉ lệ (vd 0.15 = ±15%)' })
  sfxVolumeJitter = 0.0;

  // Debug
  @property({ tooltip: 'In log debug' })
  debugLog = false;

  // runtime
  private _cd = 0;
  private _tmp = new Vec3();

  onLoad() {
    if (!this.flower) this.flower = this.getComponent(FlowerSpineMulti);

    // Chuẩn bị AudioSource (không dùng oneShot)
    if (!this.audioSource) {
      // Thêm AudioSource trên chính node này nếu chưa có
      this.audioSource = this.getComponent(AudioSource) || this.addComponent(AudioSource);
    }
    // Thiết lập cơ bản
    this.audioSource.playOnAwake = false;
    this.audioSource.loop = false;
    // Không set clip mặc định ở đây vì sẽ set theo từng lần bắn/level
  }

  update(dt: number) {
    this._cd -= dt;
    if (this._cd > 0) return;

    const target = this._pickNearestTarget();
    if (!target) return;

    this._cd = this.fireInterval;

    // xác định trái/phải theo hitPoint
    const hitPos = target.getHitWorldPos(this._tmp);
    const left = hitPos.x < this.node.worldPosition.x;
    this.flower?.playAttackLR(left);

    // phát SFX bắn (phát THƯỜNG)
    const level = Math.max(1, Math.min((this.flower?.level ?? 1), this.damageByLevel.length));
    this._playShootSfxNormal(level);

    // spawn đạn
    this._spawnProjectile(target, level);
  }

  // ===== Chọn zombie GẦN NHẤT trong bán kính =====
  private _pickNearestTarget(): ZombieTarget | null {
    const all = ZombieTarget.getAll();
    if (all.length === 0) return null;

    const me = this.node.worldPosition;
    const r2 = this.radius * this.radius;

    let best: ZombieTarget | null = null;
    let bestD2 = Number.POSITIVE_INFINITY;

    for (const z of all) {
      if (!z.node.activeInHierarchy || z.isDead) continue;

      const hp = z.getHitWorldPos(this._tmp); // điểm trúng trên zombie
      const dx = hp.x - me.x, dy = hp.y - me.y, dz = hp.z - me.z;
      const d2 = dx*dx + dy*dy + dz*dz;

      if (d2 <= r2 && d2 < bestD2) {
        bestD2 = d2;
        best = z;
      }
    }
    return best;
  }

  // ===== Tạo & cấu hình viên đạn =====
  private _spawnProjectile(target: ZombieTarget, level: number) {
    const tpl = this._getTplForLevel(level);
    if (!tpl) {
      if (this.debugLog) console.warn('[FlowerShooter] Missing projectile template for level', level);
      return;
    }

    const projNode = instantiate(tpl);
    projNode.active = true;

    // đặt vị trí xuất phát theo muzzle (world)
    const start = this.muzzle ? this.muzzle.worldPosition : this.node.worldPosition;
    projNode.setWorldPosition(start);

    // gắn vào parent chứa đạn, giữ nguyên world transform (không bị flip/scale của Flower)
    const parent = this._getProjectileParent();
    projNode.setParent(parent, true);

    // cấu hình logic bay/đụng
    const proj = projNode.getComponent(Projectile) ?? projNode.addComponent(Projectile);
    proj.damage = this.damageByLevel[level - 1] ?? this.damageByLevel[0] ?? 10;
    proj.speed  = this.projectileSpeed;
    proj.setTarget(target);

    if (this.debugLog) {
      console.log(`[FlowerShooter] fire L${level} dmg=${proj.damage} from`, start, '→', target.node.name);
    }
  }

  private _getTplForLevel(level: number): Node | null {
    const i = Math.min(this.projectileTemplates.length - 1, Math.max(0, level - 1));
    return this.projectileTemplates[i] || null;
  }

  private _getProjectileParent(): Node {
    if (this.projectileParent && this.projectileParent.isValid) return this.projectileParent;
    const scene = this.node.scene;
    const canvas = scene?.getChildByName('Canvas');
    const projGroup = canvas?.getChildByName('Projectiles');
    return projGroup || this.node.parent || this.node;
  }

  // ===== SFX (PHÁT THƯỜNG) =====
  private _playShootSfxNormal(level: number) {
    const src = this.audioSource;
    if (!src) return;

    const clip = this.shootSfxByLevel[level - 1] || this.defaultShootSfx;
    if (!clip) return;

    const jitter = Math.max(0, this.sfxVolumeJitter);
    const vol = this.sfxVolume * (1 + (Math.random() * 2 - 1) * jitter);
    const finalVol = Math.max(0, Math.min(1, vol));

    try {
      // Phát kiểu "bình thường": stop → set clip/volume → play
      // Lưu ý: phát thường sẽ bị "ghi đè" nếu bắn quá nhanh
      src.stop();
      src.clip = clip;
      src.volume = finalVol;
      src.loop = false;

      // Reset về đầu nếu API có hỗ trợ (tuỳ version):
      try {
        // @ts-ignore
        if ((src as any).currentTime !== undefined) (src as any).currentTime = 0;
      } catch {}

      src.play();
    } catch (e) {
      if (this.debugLog) console.warn('[FlowerShooter] play sfx error:', e);
    }
  }
}
