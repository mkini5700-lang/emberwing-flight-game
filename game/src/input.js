// Emberwing input — keyboard flight controls plus mouse drag steering,
// wheel throttle and clickable mission cards.
(function () {
  'use strict';

  function createInput(canvas, handlers) {
    var keys = {};
    var input = {
      pitch: 0, roll: 0, rudder: 0, throttleDelta: 0, brake: false,
      mouseSteer: { pitch: 0, roll: 0, active: false },
    };
    var dragging = false, dragX = 0, dragY = 0;

    window.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) {
        e.preventDefault();
      }
      if (e.repeat) return;
      keys[k] = true;
      handlers.onKey(k, e);
    });
    window.addEventListener('keyup', function (e) {
      keys[e.key.toLowerCase()] = false;
    });
    window.addEventListener('blur', function () { keys = {}; });

    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; dragX = e.clientX; dragY = e.clientY;
      input.mouseSteer.active = true;
      handlers.onPointer(e.clientX, e.clientY);
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      input.mouseSteer.roll = EW.clamp((e.clientX - dragX) / 130, -1, 1);
      input.mouseSteer.pitch = EW.clamp((dragY - e.clientY) / 130, -1, 1);
    });
    window.addEventListener('pointerup', function () {
      dragging = false;
      input.mouseSteer.active = false;
      input.mouseSteer.pitch = 0; input.mouseSteer.roll = 0;
    });
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      handlers.onWheel(e.deltaY < 0 ? 0.07 : -0.07);
    }, { passive: false });

    // Fold the held keys (and any mouse drag) into one control sample.
    input.sample = function () {
      var pitch = 0, roll = 0, rudder = 0, throttleDelta = 0;
      if (keys['w'] || keys['arrowup']) pitch += 1;
      if (keys['s'] || keys['arrowdown']) pitch -= 1;
      if (keys['a'] || keys['arrowleft']) roll -= 1;
      if (keys['d'] || keys['arrowright']) roll += 1;
      if (keys['q']) rudder -= 1;
      if (keys['e']) rudder += 1;
      if (keys['shift']) throttleDelta += 0.55;
      if (keys['control']) throttleDelta -= 0.55;
      if (keys['+'] || keys['=']) throttleDelta += 0.55;
      if (keys['-'] || keys['_']) throttleDelta -= 0.55;
      if (input.mouseSteer.active) {
        pitch = EW.clamp(pitch + input.mouseSteer.pitch, -1, 1);
        roll = EW.clamp(roll + input.mouseSteer.roll, -1, 1);
      }
      input.pitch = pitch; input.roll = roll; input.rudder = rudder;
      input.throttleDelta = throttleDelta;
      input.brake = !!keys[' '];
      return input;
    };
    input.isDown = function (k) { return !!keys[k]; };
    return input;
  }

  EW.input = { createInput: createInput };
})();
