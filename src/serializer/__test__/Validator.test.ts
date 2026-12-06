/* eslint-disable @typescript-eslint/no-unused-expressions */
import Ajv from "ajv";
import { describe, it, expect } from "vitest";

import { Vec2 } from "../../common/Vec2";
import { CircleShape } from "../../collision/shape/CircleShape";
import { BoxShape } from "../../collision/shape/BoxShape";
import { DistanceJoint } from "../../dynamics/joint/DistanceJoint";
import { World } from "../../dynamics/World";

import { Serializer } from "..";

import schema from "../schema.json";

describe("Serializer", function () {
  var ajv = new Ajv();
  var validate = ajv.compile(schema);

  it("produces valid schema", function () {
    var world = new World();

    var circle = new CircleShape(1);
    var box = new BoxShape(1, 1);

    var b1 = world.createBody({
      position: new Vec2(0, 0),
      type: "dynamic",
    });

    b1.createFixture(circle);

    var b2 = world.createBody({
      position: new Vec2(2, 0),
      type: "dynamic",
    });
    b2.createFixture(box);

    world.createJoint(
      new DistanceJoint({
        bodyA: b1,
        localAnchorA: new Vec2(6, 0),
        bodyB: b2,
        localAnchorB: new Vec2(0, -1),
      }),
    );

    var json = Serializer.toJson(world);

    // console.log(JSON.stringify(json, null, " "));

    var valid = validate(json);
    console.log(valid || validate.errors);
    expect(valid).be.true;
  });

  it("produces valid schema for a drag pad scene and its cargo", function () {
    var world = new World({ gravity: new Vec2(0, -10) });

    // the drag pad at the origin, and the plain platform beside it
    world.createDragPad({
      center: { x: 0, y: 0 },
      halfWidth: 3,
      halfHeight: 0.2,
      captureHeight: 0.5,
      coefficient: 0.8,
    });
    var flat = world.createBody({ position: new Vec2(12, 0) });
    flat.createFixture(new BoxShape(8, 0.2), { friction: 0, restitution: 0 });

    // two cargo boxes, stepped far enough that the first is well into the pad
    for (var x of [-1.5, 8]) {
      var cargo = world.createBody({
        type: "dynamic",
        position: new Vec2(x, 1),
        linearVelocity: new Vec2(4, 0),
      });
      cargo.createFixture(new BoxShape(0.3, 0.3), { density: 1, friction: 0, restitution: 0 });
    }
    for (var i = 0; i < 40; i++) {
      world.step(1 / 60);
    }

    var json = Serializer.toJson(world);

    var valid = validate(json);
    console.log(valid || validate.errors);
    expect(valid).be.true;

    // the work order round-trips, and its pads come back with it
    var world2 = Serializer.fromJson(json);
    expect(world2.getDragPadList().length).equal(1);
    expect(Serializer.toJson(world2)).deep.equal(json);
  });
});
