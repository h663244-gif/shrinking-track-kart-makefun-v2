// input-controls.js — keyboard and mouse/touch driving input.
// WASD/arrows steer and throttle, Shift drifts, Space uses the item,
// F fuses two held items, P pauses, M mutes. On-screen touch pads are
// drawn by the HUD and fed through the same state object.

export class InputControls {
  constructor(canvas) {
    this.keys = new Set();
    this.pressedThisFrame = new Set();
    this.touch = { steer: 0, throttle: 0, drift: false, useItem: false, fuse: false };
    this.canvas = canvas;
    this.mouseSteer = null;
    this.bindKeyboard();
    this.bindPointer();
  }

  bindKeyboard() {
    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressedThisFrame.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touch = { steer: 0, throttle: 0, drift: false, useItem: false, fuse: false };
    });
  }

  bindPointer() {
    if (!this.canvas) return;
    const update = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      this.pointer = { x: x * 1280, y: y * 720 };
      return this.pointer;
    };
    this.canvas.addEventListener('pointerdown', (event) => {
      this.pointerDown = true;
      update(event);
      if (this.onPointerDown) this.onPointerDown(this.pointer);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      update(event);
    });
    const release = () => {
      this.pointerDown = false;
      this.touch = { steer: 0, throttle: 0, drift: false, useItem: false, fuse: false };
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
    this.canvas.addEventListener('pointerleave', release);
  }

  setHeldKeys(codes) {
    // Playtest hook: drive through the same path as real keys.
    this.keys = new Set(codes);
    for (const code of codes) this.pressedThisFrame.add(code);
  }

  isDown(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  wasPressed(...codes) {
    return codes.some((code) => this.pressedThisFrame.has(code));
  }

  drivingInput() {
    let steer = 0;
    if (this.isDown('KeyA', 'ArrowLeft')) steer -= 1;
    if (this.isDown('KeyD', 'ArrowRight')) steer += 1;
    steer += this.touch.steer;
    let throttle = 0;
    if (this.isDown('KeyW', 'ArrowUp')) throttle += 1;
    if (this.isDown('KeyS', 'ArrowDown')) throttle -= 1;
    throttle += this.touch.throttle;
    return {
      steer: Math.max(-1, Math.min(1, steer)),
      throttle: Math.max(-1, Math.min(1, throttle)),
      drift: this.isDown('ShiftLeft', 'ShiftRight', 'KeyK') || this.touch.drift,
      useItem: this.wasPressed('Space', 'KeyJ') || this.touch.useItem,
      fuseItems: this.wasPressed('KeyF', 'KeyL') || this.touch.fuse,
    };
  }

  menuAction() {
    if (this.wasPressed('Enter', 'Space')) return 'confirm';
    if (this.wasPressed('ArrowLeft', 'KeyA')) return 'left';
    if (this.wasPressed('ArrowRight', 'KeyD')) return 'right';
    if (this.wasPressed('ArrowUp', 'KeyW')) return 'up';
    if (this.wasPressed('ArrowDown', 'KeyS')) return 'down';
    if (this.wasPressed('Escape')) return 'back';
    return null;
  }

  endFrame() {
    this.pressedThisFrame.clear();
    this.touch.useItem = false;
    this.touch.fuse = false;
  }
}

export const CONTROL_HELP = [
  ['W / ↑', 'Accelerate'],
  ['S / ↓', 'Brake / reverse'],
  ['A D / ← →', 'Steer across the road'],
  ['Shift', 'Hold to drift, release for mini-turbo'],
  ['Space', 'Use item'],
  ['F', 'Fuse two held items into a stronger one'],
  ['P', 'Pause'],
  ['M', 'Mute'],
];
