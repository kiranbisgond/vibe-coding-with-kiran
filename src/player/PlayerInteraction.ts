import * as THREE from 'three';
import type { InteractableTarget } from '../types/game';

const _screenCenter = new THREE.Vector2(0, 0);

export class PlayerInteraction {
  private raycaster = new THREE.Raycaster();
  private interactables: InteractableTarget[] = [];
  private proxyMeshes: THREE.Mesh[] = [];
  private proxyToTarget = new Map<THREE.Object3D, InteractableTarget>();

  private currentTarget: InteractableTarget | null = null;
  private raycastAccumulator = 0;

  constructor(initialInteractables: InteractableTarget[] = []) {
    this.raycaster.layers.set(1);
    this.raycaster.far = 4.0;

    for (const item of initialInteractables) {
      this.registerInteractable(item);
    }
  }

  public registerInteractable(target: InteractableTarget): void {
    if (this.interactables.some((t) => t.id === target.id)) {
      this.unregisterInteractable(target.id);
    }
    this.interactables.push(target);
    this.proxyMeshes.push(target.proxyMesh);
    this.proxyToTarget.set(target.proxyMesh, target);
  }

  public unregisterInteractable(id: string): void {
    const idx = this.interactables.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const [removed] = this.interactables.splice(idx, 1);
    const meshIdx = this.proxyMeshes.indexOf(removed.proxyMesh);
    if (meshIdx !== -1) this.proxyMeshes.splice(meshIdx, 1);
    this.proxyToTarget.delete(removed.proxyMesh);
    if (this.currentTarget?.id === id) {
      this.currentTarget = null;
    }
  }

  public updateInteractable(
    id: string,
    patch: Partial<Pick<InteractableTarget, 'label' | 'actionText' | 'subText'>>,
  ): void {
    const target = this.interactables.find((t) => t.id === id);
    if (!target) return;
    if (patch.label !== undefined) target.label = patch.label;
    if (patch.actionText !== undefined) target.actionText = patch.actionText;
    if (patch.subText !== undefined) target.subText = patch.subText;
  }

  public getCurrentTarget(): InteractableTarget | null {
    return this.currentTarget;
  }

  public update(dt: number, camera: THREE.PerspectiveCamera): InteractableTarget | null {
    this.raycastAccumulator += dt;
    if (this.raycastAccumulator < 0.04) {
      return this.currentTarget;
    }
    this.raycastAccumulator = 0;

    this.raycaster.setFromCamera(_screenCenter, camera);
    const hits = this.raycaster.intersectObjects(this.proxyMeshes, false);

    if (hits.length > 0) {
      for (let i = 0; i < hits.length; i++) {
        const hit = hits[i];
        const target = this.proxyToTarget.get(hit.object);
        if (!target) continue;
        const maxDist = target.maxDistance ?? 3.2;
        if (hit.distance <= maxDist) {
          this.currentTarget = target;
          return this.currentTarget;
        }
      }
    }

    this.currentTarget = null;
    return null;
  }

  public clearTarget(): void {
    this.currentTarget = null;
  }

  public updateTargetSubText(id: string, subText: string): void {
    this.updateInteractable(id, { subText });
  }
}
