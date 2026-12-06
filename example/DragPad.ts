/*
 * Copyright (c) Erin Catto
 * Licensed under the MIT license
 */

// A cargo box slid over a static drag pad slows down tick by tick, while the box
// beside it, over a plain platform, keeps its velocity. The pad's rule applies a
// force at each body's center, opposite to and proportional to its horizontal
// velocity, at the start of every step.

import { Vec2, World, Box, Testbed } from "planck/with-testbed";

const world = new World({
  gravity: { x: 0, y: -10 },
});

// The drag pad: a static slab centered at the origin, half width 3, half height
// 0.2. Its rule slows any dynamic body whose center is below y = 0.7 and between
// x = -3 and x = 3, by a force of 0.8 times its horizontal velocity.
world.createDragPad({
  center: { x: 0, y: 0 },
  halfWidth: 3,
  halfHeight: 0.2,
  captureHeight: 0.5,
  coefficient: 0.8,
});

// The plain platform beside it, same height, centered at x = 12, half width 8.
const flat = world.createBody({
  type: "static",
  position: { x: 12, y: 0 },
});
flat.createFixture({
  shape: new Box(8, 0.2),
  friction: 0,
  restitution: 0,
});

// Two cargo boxes, half width and height 0.3, density 1 (mass 0.36), sliding
// right at 4 m/s from y = 1.
for (const x of [-1.5, 8]) {
  const cargo = world.createBody({
    type: "dynamic",
    position: { x, y: 1 },
    linearVelocity: new Vec2(4, 0),
  });
  cargo.createFixture({
    shape: new Box(0.3, 0.3),
    density: 1,
    friction: 0,
    restitution: 0,
  });
}

const testbed = Testbed.mount();
testbed.y = 0;
testbed.start(world);
