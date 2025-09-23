// assets/scripts/FrameByFrame.ts
import { _decorator, Component, Animation, AnimationClip, SpriteFrame } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('FrameByFrame')
export class FrameByFrame extends Component {
  @property({ type: [SpriteFrame], tooltip: 'Kéo các SpriteFrame theo đúng thứ tự vào đây' })
  frames: SpriteFrame[] = [];

  @property({ tooltip: 'FPS' })
  fps = 12;

  @property({ tooltip: 'Lặp lại?' })
  loop = true;

  private _anim!: Animation;

  onLoad() {
    this._anim = this.getComponent(Animation) || this.node.addComponent(Animation);

    // ✅ Tạo clip từ danh sách SpriteFrame (3.6.1)
    const clip = AnimationClip.createWithSpriteFrames(this.frames, this.fps);
    clip.name = 'frame_run';
    clip.wrapMode = this.loop ? AnimationClip.WrapMode.Loop : AnimationClip.WrapMode.Normal;

    this._anim.defaultClip = clip;
    this._anim.play(clip.name);
  }
}
