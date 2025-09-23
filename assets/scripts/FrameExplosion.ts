// assets/scripts/FrameExplosion.ts
import { _decorator, Component, Sprite, SpriteFrame } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('FrameExplosion')
export class FrameExplosion extends Component {
  @property({ type: [SpriteFrame], tooltip: 'Các frame theo thứ tự 0..n' })
  frames: SpriteFrame[] = [];

  @property({ tooltip: 'Số khung hình mỗi giây' })
  fps = 20;

  @property({ tooltip: 'Phát ngay khi bật node' })
  playOnEnable = false;

  @property({ tooltip: 'Lặp vô hạn' })
  loop = false;

  @property({ tooltip: 'Tự ẩn node khi xong (nếu không loop)' })
  autoHide = true;

  @property({ tooltip: 'Tự destroy node khi xong (ưu tiên hơn autoHide)' })
  autoDestroy = false;

  private _sp!: Sprite;
  private _t = 0;
  private _idx = -1;
  private _playing = false;

  onLoad() {
    this._sp = this.getComponent(Sprite) || this.addComponent(Sprite);
  }

  onEnable() {
    if (this.playOnEnable) this.play();
  }

  update(dt: number) {
    if (!this._playing || this.frames.length === 0 || this.fps <= 0) return;

    this._t += dt;
    const newIdx = Math.floor(this._t * this.fps);

    if (this.loop) {
      const i = newIdx % this.frames.length;
      if (i !== this._idx) {
        this._idx = i;
        this._sp.spriteFrame = this.frames[i];
      }
      return;
    }

    // one-shot
    if (newIdx >= this.frames.length) {
      this._finish();
      return;
    }
    if (newIdx !== this._idx) {
      this._idx = newIdx;
      this._sp.spriteFrame = this.frames[newIdx];
    }
  }

  /** Bắt đầu phát (one-shot nếu loop=false) */
  play() {
    if (this.frames.length === 0) return;
    this._t = 0;
    this._idx = -1;
    this._playing = true;
    this.node.active = true;
  }

  /** Dừng ngay (không gọi finish) */
  stop() {
    this._playing = false;
  }

  private _finish() {
    this._playing = false;
    this._idx = this.frames.length - 1;
    this._sp.spriteFrame = this.frames[this._idx];
    if (this.autoDestroy) {
      this.node.destroy();
    } else if (this.autoHide) {
      this.node.active = false;
    }
    // có thể emit nếu cần: this.node.emit('fx-finished');
  }
}
