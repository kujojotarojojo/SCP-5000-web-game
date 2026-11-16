/* ============================================================
 * SCP-5000：绝对排斥 —— 键位设置场景（keybind.ts）
 * 从菜单·系统页进入：列出 8 个动作，选中后按新键完成重定义。
 * 冲突检测；别名（Enter/空格/WASD/方向键）始终保留作兼容回退。
 * ============================================================ */

import {
  Scene, EngineCtrl, Input, CFG, PAL, W, H, drawText, drawPanel, drawRule, drawCRT, clamp,
  KeyName, KEY_ACTION_LABEL, keyDisplayName, primaryKeyOf, codeOccupiedBy, saveCfg, sfxDeny,
} from './core';
import { sfx } from './audio';

const ACTIONS: KeyName[] = ['up', 'down', 'left', 'right', 'confirm', 'cancel', 'filter', 'menu'];
export { ACTIONS };

export class KeybindScene implements Scene {
  t = 0;
  sel = 0;
  /** 'list' 选择动作 / 'listen' 等待新键 / 'done' 提示后自动回 */
  mode: 'list' | 'listen' | 'done' = 'list';
  private listenAction: KeyName | null = null;
  private msg = '';
  private msgT = 0;
  private flashT = 0;   // 冲突红闪
  private hooked = false;

  constructor(private ctrl: EngineCtrl) {}

  update(dt: number) {
    this.t += dt;
    // 挂载原始按键观察者（任意 e.code；pop 前卸载）
    if (!this.hooked) {
      Input.rawKeyListener = (e: KeyboardEvent) => this.handleRawKey(e);
      this.hooked = true;
    }
    if (this.msgT > 0) this.msgT -= dt;
    if (this.flashT > 0) this.flashT -= dt;

    if (this.mode === 'done') {
      // 仅自然衰减或 X 关闭（confirm 可能正是刚改的键，避免提示一闪而过）
      if (this.msgT <= 0 || Input.pressed('cancel')) {
        this.mode = 'list';
        this.msg = '';
      }
      return;
    }

    if (this.mode === 'listen') {
      // 等待下一按键：由 attach 的 keydown 处理（见 onKeyCapture）
      if (Input.pressed('cancel')) {
        // Esc 取消监听
        this.mode = 'list';
        this.listenAction = null;
        sfx('cancel');
      }
      return;
    }

    const n = ACTIONS.length;
    if (Input.pressed('up')) { this.sel = (this.sel + n - 1) % n; sfx('menu'); }
    if (Input.pressed('down')) { this.sel = (this.sel + 1) % n; sfx('menu'); }
    if (Input.pressed('confirm')) {
      this.listenAction = ACTIONS[this.sel];
      this.mode = 'listen';
      sfx('confirm');
    }
    if (Input.pressed('menu')) {
      // 恢复默认键位
      if (CFG.keymap && Object.keys(CFG.keymap).length > 0) {
        CFG.keymap = {};
        saveCfg();
        sfx('save');
        this.msg = '已恢复默认键位。';
        this.msgT = 1.4;
        this.mode = 'done';
      } else {
        sfxDeny();
        this.msg = '当前已是默认键位。';
        this.msgT = 1.2;
        this.mode = 'done';
      }
    }
    if (Input.pressed('cancel')) {
      Input.rawKeyListener = null;
      this.hooked = false;
      sfx('cancel');
      this.ctrl.pop();
    }
  }

  /**
   * 监听模式下捕获任意按键（含游戏键位之外的键）。
   * 由引擎 Input 之外的独立监听器调用：在 push 时挂 window capture，pop 时移除。
   */
  handleRawKey(e: KeyboardEvent) {
    if (this.mode !== 'listen' || !this.listenAction) return;
    e.preventDefault();
    e.stopPropagation();
    const code = e.code;
    // Esc：取消
    if (code === 'Escape') {
      this.mode = 'list';
      this.listenAction = null;
      sfx('cancel');
      return;
    }
    // 忽略纯修饰键单独按下
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ControlLeft' || code === 'ControlRight'
      || code === 'AltLeft' || code === 'AltRight' || code === 'MetaLeft' || code === 'MetaRight') {
      // Shift/Ctrl 允许作为键位（filter/menu 默认就是修饰键）——Alt/Meta 忽略
      if (code.startsWith('Alt') || code.startsWith('Meta')) return;
    }
    const action = this.listenAction;
    // 冲突检测：被其它动作占用则拒绝
    const occupied = codeOccupiedBy(code, action);
    if (occupied) {
      sfxDeny();
      this.flashT = 0.5;
      this.msg = `「${keyDisplayName(code)}」已被【${KEY_ACTION_LABEL[occupied].split(' / ')[0]}】占用`;
      this.msgT = 1.8;
      this.mode = 'done';
      this.listenAction = null;
      return;
    }
    // 写入并持久化
    CFG.keymap = { ...(CFG.keymap || {}), [action]: code };
    saveCfg();
    sfx('save');
    this.msg = `【${KEY_ACTION_LABEL[action].split(' / ')[0]}】已设为 ${keyDisplayName(code)}`;
    this.msgT = 1.8;
    this.mode = 'done';
    this.listenAction = null;
  }

  draw(g: CanvasRenderingContext2D) {
    g.fillStyle = '#020304';
    g.fillRect(0, 0, W, H);
    drawText(g, '键位设置', W / 2 - 44, 34, PAL.suit, 20, true);
    drawText(g, 'KEYBINDINGS · 保存于本设备', W / 2 - 96, 62, PAL.uiDim, 10);
    drawRule(g, W / 2 - 170, 82, 340, '#4a3b1c');

    if (this.mode === 'listen') {
      // 监听模式：全屏提示
      const pulse = 0.6 + Math.sin(this.t * 6) * 0.4;
      drawText(g, `为【${this.listenAction ? KEY_ACTION_LABEL[this.listenAction] : ''}】设置新按键`, W / 2 - 170, 200, PAL.ui, 16, true);
      g.globalAlpha = pulse;
      drawText(g, '▶ 按下任意一个键 ◀', W / 2 - 78, 236, PAL.yellow, 15, true);
      g.globalAlpha = 1;
      drawText(g, 'Esc 取消 · 修饰键（Shift/Ctrl）也可以作为键位', W / 2 - 150, 268, PAL.uiDim, 11);
      drawCRT(g, this.t);
      return;
    }

    // 动作列表
    ACTIONS.forEach((action, i) => {
      const y = 104 + i * 34;
      const on = i === this.sel;
      drawPanel(g, 90, y - 4, W - 180, 28, {
        alpha: on ? 0.85 : 0.4,
        border: on ? PAL.suit : '#1c2229',
        accent: 'none',
      });
      if (on) {
        g.fillStyle = 'rgba(216,164,58,0.08)';
        g.fillRect(92, y - 2, W - 184, 24);
      }
      drawText(g, KEY_ACTION_LABEL[action], 110, y + 1, on ? PAL.yellow : PAL.ui, 13, on);
      const code = primaryKeyOf(action);
      const custom = !!CFG.keymap?.[action];
      // 键帽
      const label = keyDisplayName(code);
      const kw = Math.max(56, label.length * 11 + 24);
      const kx = W - 130 - kw;
      g.fillStyle = on ? '#2a3038' : '#1a2027';
      g.fillRect(kx, y - 1, kw, 22);
      g.strokeStyle = custom ? PAL.cyan : '#3a434d';
      g.lineWidth = 1;
      g.strokeRect(kx + 0.5, y - 0.5, kw - 1, 21);
      drawText(g, label, kx + kw / 2 - label.length * 6, y + 4, custom ? PAL.cyan : PAL.uiDim, 12, true);
      if (custom) drawText(g, '自定义', kx + kw + 10, y + 4, PAL.cyan, 9);
    });

    // 操作提示
    drawText(g, '↑↓ 选择 · Z 改键 · C 恢复默认 · X 返回', W / 2 - 132, H - 60, PAL.uiDim, 11);
    drawText(g, '方向键/WASD、回车/空格等别名始终保留（兼容回退）', W / 2 - 168, H - 40, '#3f4750', 10);

    // 结果提示 / 冲突红闪
    if (this.msgT > 0 && this.msg) {
      const a = clamp(this.msgT, 0, 1);
      g.globalAlpha = a;
      const bw = this.msg.length * 12 + 36;
      drawPanel(g, W / 2 - bw / 2, 76, bw, 30, {
        alpha: 0.95,
        border: this.flashT > 0 ? PAL.danger : PAL.cyan,
        accent: 'none',
      });
      drawText(g, this.msg, W / 2 - bw / 2 + 18, 84, this.flashT > 0 ? PAL.danger : PAL.cyan, 12, true);
      g.globalAlpha = 1;
    }
    drawCRT(g, this.t);
  }
}
