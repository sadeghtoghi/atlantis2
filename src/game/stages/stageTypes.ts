import * as THREE from 'three';
import { AtlantisMaterials } from '../materials';
import { PhysicsEngine } from '../physics';
import { GameTelemetry } from '../types';
import { VRRig } from '../vrRig';

export interface StageContext {
  scene: THREE.Scene;
  stageGroup: THREE.Group;
  physics: PhysicsEngine;
  materials: AtlantisMaterials;
  vrRig: VRRig;
  telemetry: GameTelemetry;
  onComplete: (bonusScore: number) => void;
  onFail: (reason: string) => void;
}

export interface StageController {
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}
