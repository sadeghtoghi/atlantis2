import * as CANNON from 'cannon-es';
import * as THREE from 'three';

export interface PhysicsBinding {
  id: string;
  mesh: THREE.Object3D;
  body: CANNON.Body;
  grabbable?: boolean;
  buoyancy?: number; // upward acceleration counteracting gravity in underwater scenes
  onCollide?: (impactSpeed: number, otherBody: CANNON.Body) => void;
  userData?: Record<string, unknown>;
}

const _handPos = new THREE.Vector3();
const _handQuat = new THREE.Quaternion();
const _targetPos = new CANNON.Vec3();
const _diff = new CANNON.Vec3();
const _vel = new CANNON.Vec3();

export class PhysicsEngine {
  public world: CANNON.World;
  public defaultMaterial: CANNON.Material;
  public bindings: Map<string, PhysicsBinding> = new Map();
  private heldBodies: Map<'left' | 'right', {
    binding: PhysicsBinding;
    localOffset: CANNON.Vec3;
    prevLinearDamping: number;
    prevAngularDamping: number;
  }> = new Map();

  private underwater = true;

  constructor() {
    this.world = new CANNON.World();
    this.world.gravity.set(0, -9.82, 0);
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = false;

    this.defaultMaterial = new CANNON.Material('atlantisDefault');
    const contactMat = new CANNON.ContactMaterial(this.defaultMaterial, this.defaultMaterial, {
      friction: 0.42,
      restitution: 0.35,
    });
    this.world.addContactMaterial(contactMat);
    this.world.defaultContactMaterial = contactMat;
  }

  public setUnderwater(isUnderwater: boolean) {
    this.underwater = isUnderwater;
    this.world.gravity.set(0, isUnderwater ? -3.4 : -9.82, 0);
  }

  public addBinding(binding: PhysicsBinding): PhysicsBinding {
    binding.body.material = this.defaultMaterial;
    if (this.underwater && binding.body.type === CANNON.Body.DYNAMIC) {
      binding.body.linearDamping = Math.max(binding.body.linearDamping, 0.35);
      binding.body.angularDamping = Math.max(binding.body.angularDamping, 0.42);
    }

    if (binding.onCollide) {
      const cb = binding.onCollide;
      binding.body.addEventListener('collide', (e: { contact: CANNON.ContactEquation; body: CANNON.Body }) => {
        const impactSpeed = Math.abs(e.contact.getImpactVelocityAlongNormal());
        if (impactSpeed > 0.4) {
          cb(impactSpeed, e.body);
        }
      });
    }

    this.world.addBody(binding.body);
    this.bindings.set(binding.id, binding);
    return binding;
  }

  public addConstraint(constraint: CANNON.Constraint) {
    this.world.addConstraint(constraint);
  }

  public tryGrab(
    hand: 'left' | 'right',
    handWorldPos: THREE.Vector3,
    maxDistance = 0.24
  ): PhysicsBinding | null {
    if (this.heldBodies.has(hand)) return this.heldBodies.get(hand)!.binding;

    let closest: PhysicsBinding | null = null;
    let bestDist = maxDistance;

    for (const binding of this.bindings.values()) {
      if (!binding.grabbable) continue;
      if (binding.body.type === CANNON.Body.STATIC) continue;
      const dx = binding.body.position.x - handWorldPos.x;
      const dy = binding.body.position.y - handWorldPos.y;
      const dz = binding.body.position.z - handWorldPos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < bestDist) {
        bestDist = dist;
        closest = binding;
      }
    }

    if (!closest) return null;

    const prevLinearDamping = closest.body.linearDamping;
    const prevAngularDamping = closest.body.angularDamping;
    closest.body.linearDamping = 0.85;
    closest.body.angularDamping = 0.85;
    closest.body.wakeUp();

    this.heldBodies.set(hand, {
      binding: closest,
      localOffset: new CANNON.Vec3(0, 0, 0),
      prevLinearDamping,
      prevAngularDamping,
    });
    return closest;
  }

  public releaseGrab(hand: 'left' | 'right'): PhysicsBinding | null {
    const held = this.heldBodies.get(hand);
    if (!held) return null;
    held.binding.body.linearDamping = held.prevLinearDamping;
    held.binding.body.angularDamping = held.prevAngularDamping;
    this.heldBodies.delete(hand);
    return held.binding;
  }

  public getHeld(hand: 'left' | 'right'): PhysicsBinding | null {
    return this.heldBodies.get(hand)?.binding ?? null;
  }

  public updateHandSpring(hand: 'left' | 'right', handObject: THREE.Object3D) {
    const held = this.heldBodies.get(hand);
    if (!held) return;
    handObject.getWorldPosition(_handPos);
    handObject.getWorldQuaternion(_handQuat);

    _targetPos.set(_handPos.x, _handPos.y, _handPos.z);
    const body = held.binding.body;

    // Spring-PD controller so physical objects maintain natural weight & collide realistically
    _targetPos.vsub(body.position, _diff);
    const stiffness = 135;
    const damping = 18;
    _vel.set(
      _diff.x * stiffness - body.velocity.x * damping,
      _diff.y * stiffness - body.velocity.y * damping,
      _diff.z * stiffness - body.velocity.z * damping
    );
    body.applyForce(
      new CANNON.Vec3(_vel.x * body.mass, _vel.y * body.mass, _vel.z * body.mass),
      body.position
    );

    // Gentle rotational alignment toward hand orientation
    const targetQ = new CANNON.Quaternion(_handQuat.x, _handQuat.y, _handQuat.z, _handQuat.w);
    const invBodyQ = body.quaternion.inverse();
    const deltaQ = targetQ.mult(invBodyQ);
    if (deltaQ.w < 0) {
      deltaQ.x = -deltaQ.x;
      deltaQ.y = -deltaQ.y;
      deltaQ.z = -deltaQ.z;
      deltaQ.w = -deltaQ.w;
    }
    const angle = 2 * Math.acos(THREE.MathUtils.clamp(deltaQ.w, -1, 1));
    if (angle > 0.01) {
      const s = Math.sqrt(1 - deltaQ.w * deltaQ.w) || 1;
      const axis = new CANNON.Vec3(deltaQ.x / s, deltaQ.y / s, deltaQ.z / s);
      const torqueMag = angle * 14 * body.mass;
      body.torque.x += axis.x * torqueMag - body.angularVelocity.x * 2.2 * body.mass;
      body.torque.y += axis.y * torqueMag - body.angularVelocity.y * 2.2 * body.mass;
      body.torque.z += axis.z * torqueMag - body.angularVelocity.z * 2.2 * body.mass;
    }
  }

  public step(dt: number) {
    const safeDt = Math.min(dt, 0.05);

    // Apply per-object buoyancy & fluid turbulence
    for (const binding of this.bindings.values()) {
      if (binding.body.type === CANNON.Body.DYNAMIC && binding.buoyancy) {
        binding.body.applyForce(
          new CANNON.Vec3(0, binding.buoyancy * binding.body.mass, 0),
          binding.body.position
        );
      }
    }

    this.world.step(1 / 72, safeDt, 4); // 72Hz matches Meta Quest 2 native refresh!

    // Sync Three.js meshes from physics bodies
    for (const binding of this.bindings.values()) {
      binding.mesh.position.set(
        binding.body.position.x,
        binding.body.position.y,
        binding.body.position.z
      );
      binding.mesh.quaternion.set(
        binding.body.quaternion.x,
        binding.body.quaternion.y,
        binding.body.quaternion.z,
        binding.body.quaternion.w
      );
    }
  }

  public clearAll() {
    this.heldBodies.clear();
    for (const c of [...this.world.constraints]) {
      this.world.removeConstraint(c);
    }
    for (const b of this.bindings.values()) {
      this.world.removeBody(b.body);
    }
    this.bindings.clear();
  }
}
