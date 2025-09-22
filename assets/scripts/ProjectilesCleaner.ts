// assets/scripts/ProjectilesCleaner.ts
import { _decorator, Component, Node } from 'cc';
const { ccclass, property } = _decorator;

/** Gắn lên node Canvas/Projectiles.
 *  Start: ẩn hoặc xoá mọi child đang có sẵn (template/placeholder),
 *  nhưng giữ Projectiles ACTIVE để đạn spawn sau vẫn hiển thị.
 */
@ccclass('ProjectilesCleaner')
export class ProjectilesCleaner extends Component {
  @property({tooltip: 'Nếu bật, xoá hẳn con; nếu tắt, chỉ set active=false'})
  destroyChildren = false;

  @property({tooltip: 'Chỉ áp dụng cho các con có tên bắt đầu bằng tiền tố này (để trống = tất cả). Ví dụ: "P_"'})
  namePrefix = '';

  start() {
    const children = [...this.node.children]; // clone cho an toàn
    for (const c of children) {
      if (this.namePrefix && !c.name.startsWith(this.namePrefix)) continue;
      if (this.destroyChildren) c.destroy();
      else c.active = false;
    }
    // Đảm bảo bản thân Projectiles luôn active để đạn mới nhìn thấy
    this.node.active = true;
  }
}
