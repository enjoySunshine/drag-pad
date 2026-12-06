import { describe, it, expect } from "vitest";

import { Vec2 } from "../common/Vec2";
import { World } from "../dynamics/World";
import { Body } from "../dynamics/Body";
import { BoxShape } from "../collision/shape/BoxShape";
import { Serializer } from "../serializer/index";

// registers Box-Box collision
import "../collision/shape/CollidePolygon";

const HZ = 60;
const DT = 1 / HZ;

function build(coefficient: number = 0.8) {
  const world = new World({ gravity: new Vec2(0, -10) });

  // the drag pad: a static slab at the origin, half width 3, half height 0.2,
  // whose rule slows boxes with centers below y = 0.7 and between x = -3 and x = 3
  const pad = world.createDragPad({
    center: { x: 0, y: 0 },
    halfWidth: 3,
    halfHeight: 0.2,
    captureHeight: 0.5,
    coefficient,
  });

  // the plain platform beside it, same height
  const flat = world.createBody({ position: new Vec2(12, 0) });
  flat.createFixture(new BoxShape(8, 0.2), { friction: 0, restitution: 0 });

  // two cargo boxes; density 1 over a 0.6 x 0.6 box gives mass 0.36
  const cargo = [
    world.createBody({ type: "dynamic", position: new Vec2(-1.5, 1), linearVelocity: new Vec2(4, 0) }),
    world.createBody({ type: "dynamic", position: new Vec2(8, 1), linearVelocity: new Vec2(4, 0) }),
  ];
  for (const body of cargo) {
    body.createFixture(new BoxShape(0.3, 0.3), { density: 1, friction: 0, restitution: 0 });
  }

  return { world, pad, flat, cargo };
}

function state(cargo: Body[]) {
  return cargo.map((body) => {
    const p = body.getPosition();
    const v = body.getLinearVelocity();
    return { x: p.x, y: p.y, vx: v.x };
  });
}

/** The dynamic cargo boxes of a world, in the order the world lists them. */
function cargoOf(world: World): Body[] {
  const cargo: Body[] = [];
  for (let body = world.getBodyList(); body; body = body.getNext()) {
    if (body.isDynamic()) {
      cargo.push(body);
    }
  }
  return cargo;
}

describe("DragPad", function (): void {
  it("slows the cargo over the pad, and leaves the cargo on the plain platform at its velocity", function (): void {
    const { world, cargo } = build(0.8);

    const at: Record<number, ReturnType<typeof state>> = {};
    for (let i = 1; i <= 60; i++) {
      world.step(DT);
      if (i === 1 || i === 20 || i === 40 || i === 60) {
        at[i] = state(cargo);
      }
    }

    // tick 1: nothing has been slowed yet, both boxes at start + 4 * 1/60
    expect(at[1][0].x).closeTo(-1.433333333333333, 1e-12);
    expect(at[1][0].y).closeTo(0.9972222222222222, 1e-12);
    expect(at[1][0].vx).equal(4.0);
    expect(at[1][1].x).closeTo(8.066666666666666, 1e-12);
    expect(at[1][1].y).closeTo(0.9972222222222222, 1e-12);
    expect(at[1][1].vx).equal(4.0);

    // tick 20
    expect(at[20][0].x).closeTo(-0.201924771459364, 1e-12);
    expect(at[20][0].y).closeTo(0.5146564328251699, 1e-12);
    expect(at[20][0].vx).closeTo(3.312134087983147, 1e-12);
    expect(at[20][1].x).closeTo(9.333333333333329, 1e-12);
    expect(at[20][1].y).closeTo(0.5146564328251699, 1e-12);
    expect(at[20][1].vx).equal(4.0);

    // tick 40
    expect(at[40][0].x).closeTo(0.5586162843281637, 1e-12);
    expect(at[40][0].y).closeTo(0.5149904033392623, 1e-12);
    expect(at[40][0].vx).closeTo(1.557039343858083, 1e-12);
    expect(at[40][1].x).closeTo(10.66666666666666, 1e-12);
    expect(at[40][1].y).closeTo(0.5149904033392623, 1e-12);
    expect(at[40][1].vx).equal(4.0);

    // tick 60
    expect(at[60][0].x).closeTo(0.9161478078183959, 1e-12);
    expect(at[60][0].y).closeTo(0.5149997298208616, 1e-12);
    expect(at[60][0].vx).closeTo(0.7319665973421616, 1e-12);
    expect(at[60][1].x).closeTo(11.99999999999999, 1e-12);
    expect(at[60][1].y).closeTo(0.5149997298208616, 1e-12);
    expect(at[60][1].vx).equal(4.0);
  });

  it("leaves both cargo boxes at their starting velocity when the coefficient is 0", function (): void {
    const { world, cargo } = build(0);

    for (let i = 0; i < 60; i++) {
      world.step(DT);
    }

    // the first box crosses the pad as if it were not there
    expect(cargo[0].getPosition().x).closeTo(2.500000000000001, 1e-12);
    expect(cargo[0].getPosition().y).closeTo(0.5149997298208616, 1e-12);
    expect(cargo[0].getLinearVelocity().x).equal(4.0);
    expect(cargo[1].getPosition().x).closeTo(11.99999999999999, 1e-12);
    expect(cargo[1].getLinearVelocity().x).equal(4.0);
  });

  it("slows the same amount per second at 30Hz, only the distance per tick differs", function (): void {
    const { world, cargo } = build(0.8);

    const at: Record<number, ReturnType<typeof state>> = {};
    for (let i = 1; i <= 20; i++) {
      world.step(1 / 30);
      if (i === 1 || i === 20) {
        at[i] = state(cargo);
      }
    }

    expect(at[1][0].x).closeTo(-1.366666666666667, 1e-12);
    expect(at[1][0].y).closeTo(0.9888888888888889, 1e-12);
    expect(at[1][0].vx).equal(4.0);

    expect(at[20][0].x).closeTo(0.4871701255463092, 1e-12);
    expect(at[20][0].y).closeTo(0.5149426943284974, 1e-12);
    expect(at[20][0].vx).closeTo(1.470791698688857, 1e-12);
    expect(at[20][1].x).closeTo(10.66666666666666, 1e-12);
    expect(at[20][1].vx).equal(4.0);

    // The rule is a force of 0.8 times the velocity, applied for one tick, so
    // the velocity decays by the same amount per second at either rate; only the
    // distance covered per tick changes with the rate.
  });

  it("keeps the world and the pad's rule across serialize and deserialize at tick 40, to tick 60", function (): void {
    const { world, cargo } = build(0.8);

    for (let i = 0; i < 40; i++) {
      world.step(DT);
    }
    expect(cargo[0].getPosition().x).closeTo(0.5586162843281637, 1e-12);

    const json = Serializer.toJson(world);
    const reloaded = Serializer.fromJson(json);

    // masses and user data are the work order's own values, both ways
    for (const body of [...cargo, ...cargoOf(reloaded)]) {
      expect(body.getMass()).closeTo(0.36, 1e-12);
      expect(body.getUserData()).equal(null);
    }

    // the pad is part of the work order, so the reloaded world has it and the
    // boxes go on slowing down
    expect(reloaded.getDragPadList().length).equal(1);
    const reloadedPad = reloaded.getDragPadList()[0];
    expect(reloadedPad.getUpperY()).closeTo(0.7, 1e-12);

    const reloadedCargo = cargoOf(reloaded);
    // the deserialized world lists its bodies in the reverse order of creation
    const first = reloadedCargo.find((body) => body.getPosition().x < 5)!;
    const second = reloadedCargo.find((body) => body.getPosition().x >= 5)!;
    for (let i = 0; i < 20; i++) {
      reloaded.step(DT);
    }

    expect(first.getPosition().x).closeTo(0.9161478078183959, 1e-12);
    expect(first.getLinearVelocity().x).closeTo(0.7319665973421616, 1e-12);
    expect(second.getPosition().x).closeTo(11.99999999999999, 1e-12);
    expect(second.getLinearVelocity().x).equal(4.0);
  });
});
