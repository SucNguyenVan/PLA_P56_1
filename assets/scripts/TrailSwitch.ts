// TrailSwitch.ts
import { _decorator, Component, Node } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('TrailSwitch')
export class TrailSwitch extends Component {
  @property(Node) trailNode: Node | null = null; // node có MotionStreak2D

  startTrail() {
    if (!this.trailNode) return;
    this.trailNode.active = true;                // Emitting = true
  }

  stopTrailAndAutoDestroy() {
    if (!this.trailNode) return;
    // tắt emitting: để vệt hiện có tự mờ trong fadeTime rồi hủy
    const ms = this.trailNode.getComponent('MotionStreak2D') as any;
    this.trailNode.active = false;               // Emitting = false
    const fade = ms?.fadeTime ?? 0.2;
    this.scheduleOnce(() => {
      this.trailNode?.destroy();                 // giả lập Autodestruct
    }, fade + 0.05);
  }
}
