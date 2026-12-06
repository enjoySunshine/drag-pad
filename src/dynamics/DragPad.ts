/*
 * Planck.js
 *
 * Copyright (c) Erin Catto, Ali Shakiba
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { Vec2, Vec2Value } from "../common/Vec2";
import type { World } from "./World";
import type { Body } from "./Body";
import { BoxShape } from "../collision/shape/BoxShape";

/**
 * A drag pad: a static slab in a world that slows dynamic bodies sliding over
 * it. At the start of every step, a body whose center is over the pad and low
 * enough gets a force at its center, opposite to and proportional to its
 * horizontal velocity. So a body in the zone slows down step by step, while a
 * body outside the zone keeps its velocity.
 *
 * The pad's slab is an ordinary static body with one box fixture, so it is
 * serialized with the rest of the world. The pad's rule is serialized with it
 * too, so a world that is saved and read back keeps decelerating.
 */
export interface DragPadDef {
  /** Center of the pad, in world coordinates. Default `{ x: 0, y: 0 }`. */
  center?: Vec2Value;

  /** Half width of the pad's slab. Default `3`. */
  halfWidth?: number;

  /** Half height of the pad's slab. Default `0.2`. */
  halfHeight?: number;

  /**
   * Fraction of a body's horizontal velocity turned into an opposing force each
   * step. Default `0.8`. A coefficient of 0 applies no force, so a body over the
   * pad keeps its velocity.
   */
  coefficient?: number;

  /**
   * How far above the pad's top surface a body's center still counts as over
   * the pad. Default `0.5`, so with a slab of half height 0.2 the zone reaches
   * y = 0.7, just above a cargo box resting on the slab.
   */
  captureHeight?: number;

  /** Friction of the pad's slab. Default `0`. */
  friction?: number;

  /** Restitution (elasticity) of the pad's slab. Default `0`. */
  restitution?: number;
}

/** Defaults for the fields of {@link DragPadDef}. */
export const DragPadDefDefault = {
  center: Vec2.zero(),
  halfWidth: 3.0,
  halfHeight: 0.2,
  coefficient: 0.8,
  captureHeight: 0.5,
  friction: 0.0,
  restitution: 0.0,
};

/**
 * Slows dynamic bodies over a static slab, in proportion to their horizontal
 * velocity.
 *
 * To create a pad use {@link World.createDragPad}. A pad made that way, or one
 * read back by deserializing its world, applies its rule at the start of every
 * step of that world.
 */
export class DragPad {
  /** @hidden */
  static readonly TYPE = "drag-pad" as const;

  /** The static body that is the pad's slab; it is in the world's body list. */
  readonly body: Body;

  /** Center of the pad. */
  readonly center: Vec2;

  /** Half width of the pad's slab. */
  readonly halfWidth: number;

  /** Half height of the pad's slab. */
  readonly halfHeight: number;

  /** Fraction of horizontal velocity turned into an opposing force each step. */
  readonly coefficient: number;

  /** How far above the pad's top surface a body's center still counts as over it. */
  readonly captureHeight: number;

  /** @hidden */
  constructor(world: World, def: DragPadDef = {}, body?: Body) {
    this.center = Vec2.clone(def.center ?? DragPadDefDefault.center);
    this.halfWidth = def.halfWidth ?? DragPadDefDefault.halfWidth;
    this.halfHeight = def.halfHeight ?? DragPadDefDefault.halfHeight;
    this.coefficient = def.coefficient ?? DragPadDefDefault.coefficient;
    this.captureHeight = def.captureHeight ?? DragPadDefDefault.captureHeight;

    if (body) {
      this.body = body;
    } else {
      this.body = world.createBody({ position: Vec2.clone(this.center) });
      this.body.createFixture(new BoxShape(this.halfWidth, this.halfHeight), {
        friction: def.friction ?? DragPadDefDefault.friction,
        restitution: def.restitution ?? DragPadDefDefault.restitution,
      });
    }

    world._addDragPad(this);
  }

  /** The left edge of the pad's zone; a body's center must be to the right of it. */
  getLowerX(): number {
    return this.center.x - this.halfWidth;
  }

  /** The right edge of the pad's zone; a body's center must be to the left of it. */
  getUpperX(): number {
    return this.center.x + this.halfWidth;
  }

  /** The height below which a body's center counts as over the pad. */
  getUpperY(): number {
    return this.center.y + this.halfHeight + this.captureHeight;
  }

  /** Is `point`, a body's center, over the pad and low enough to be slowed? */
  contains(point: Vec2Value): boolean {
    return point.y < this.getUpperY() && point.x > this.getLowerX() && point.x < this.getUpperX();
  }

  /**
   * Applies the deceleration rule for one step, before the world integrates
   * forces. Bodies outside the zone are left alone; with a coefficient of 0 no
   * force is applied, so a body over the pad keeps its velocity.
   */
  apply(): void {
    if (this.coefficient === 0) {
      return;
    }
    const world = this.body.getWorld();
    for (let body = world.getBodyList(); body; body = body.getNext()) {
      if (!body.isDynamic()) {
        continue;
      }
      const point = body.getWorldCenter();
      if (this.contains(point)) {
        const vx = body.getLinearVelocity().x;
        body.applyForceToCenter(new Vec2(-this.coefficient * vx, 0), true);
      }
    }
  }

  /** Removes the pad and its slab from its world. */
  destroy(): void {
    this.body.getWorld().destroyDragPad(this);
  }

  /** @hidden */
  _serialize(): object {
    return {
      type: DragPad.TYPE,
      body: this.body,
      center: this.center,
      halfWidth: this.halfWidth,
      halfHeight: this.halfHeight,
      coefficient: this.coefficient,
      captureHeight: this.captureHeight,
    };
  }

  /** @hidden */
  static _deserialize(data: any, world: World, restore: (classHint: any, obj: any, context: any) => any): DragPad {
    const body = restore(null, data.body, world);
    return new DragPad(world, data, body);
  }
}
