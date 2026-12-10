import * as THREE from 'three';

interface NavNode {
  id: string;
  pos: THREE.Vector3;
  neighbors: string[];
}

/**
 * Clean, deterministic corridor waypoint graph covering the exterior sidewalk,
 * automatic entrance, front/back cross-corridors, all 4 shopping aisles, and the checkout queue.
 * Guarantees customers never clip through shelves or get stuck.
 */
export class CustomerNavigator {
  private nodes = new Map<string, NavNode>();

  public readonly queueSpots: THREE.Vector3[] = [
    new THREE.Vector3(-4.0, 0, 4.78), // Spot 0: Front of checkout belt
    new THREE.Vector3(-2.7, 0, 4.78), // Spot 1
    new THREE.Vector3(-1.5, 0, 4.78), // Spot 2
    new THREE.Vector3(-0.3, 0, 4.78), // Spot 3
    new THREE.Vector3(0.9, 0, 4.78),  // Spot 4
  ];

  constructor() {
    const raw: { id: string; x: number; z: number; neighbors: string[] }[] = [
      // Exterior sidewalk spawn/exit points
      { id: 'ext_left', x: -8.8, z: 8.6, neighbors: ['ext_door'] },
      { id: 'ext_right', x: 8.8, z: 8.6, neighbors: ['ext_door'] },
      { id: 'ext_door', x: 0.0, z: 7.5, neighbors: ['ext_left', 'ext_right', 'door_in'] },

      // Entrance threshold & inner vestibule
      { id: 'door_in', x: 0.0, z: 4.8, neighbors: ['ext_door', 'front_c2', 'queue_entry'] },
      { id: 'queue_entry', x: 1.4, z: 4.78, neighbors: ['door_in', 'front_c2', 'front_c3'] },

      // Front cross-corridor (Z = +2.2, clear north of checkout counter)
      { id: 'front_c0', x: -6.0, z: 2.2, neighbors: ['front_c1', 'lane0_mid'] },
      { id: 'front_c1', x: -2.55, z: 2.2, neighbors: ['front_c0', 'front_c2', 'lane1_mid'] },
      { id: 'front_c2', x: 0.75, z: 2.2, neighbors: ['front_c1', 'front_c3', 'door_in', 'queue_entry', 'lane2_mid'] },
      { id: 'front_c3', x: 4.85, z: 2.2, neighbors: ['front_c2', 'queue_entry', 'lane3_mid'] },

      // Aisle midpoints (Z = -1.2)
      { id: 'lane0_mid', x: -6.0, z: -1.2, neighbors: ['front_c0', 'back_c0'] },
      { id: 'lane1_mid', x: -2.55, z: -1.2, neighbors: ['front_c1', 'back_c1'] },
      { id: 'lane2_mid', x: 0.75, z: -1.2, neighbors: ['front_c2', 'back_c2'] },
      { id: 'lane3_mid', x: 4.85, z: -1.2, neighbors: ['front_c3', 'back_c3'] },

      // Back cross-corridor (Z = -4.2, clear south of warehouse wall & supplier desk)
      { id: 'back_c0', x: -4.8, z: -4.0, neighbors: ['lane0_mid', 'back_c1'] },
      { id: 'back_c1', x: -2.55, z: -4.2, neighbors: ['back_c0', 'lane1_mid', 'back_c2'] },
      { id: 'back_c2', x: 0.75, z: -4.2, neighbors: ['back_c1', 'lane2_mid', 'back_c3', 'wh_door'] },
      { id: 'back_c3', x: 4.85, z: -4.2, neighbors: ['back_c2', 'lane3_mid'] },

      // Warehouse doorway & interior stock-handling nodes (used by Shelf Arranger staff)
      { id: 'wh_door', x: 0.0, z: -5.9, neighbors: ['back_c2', 'wh_center'] },
      { id: 'wh_center', x: 0.0, z: -8.3, neighbors: ['wh_door', 'wh_drop', 'wh_racks'] },
      { id: 'wh_drop', x: -3.2, z: -8.4, neighbors: ['wh_center'] },
      { id: 'wh_racks', x: 3.4, z: -8.4, neighbors: ['wh_center'] },
    ];

    for (const item of raw) {
      this.nodes.set(item.id, {
        id: item.id,
        pos: new THREE.Vector3(item.x, 0, item.z),
        neighbors: item.neighbors,
      });
    }
  }

  private secondFloorEnabled = false;

  public enableSecondFloor(): void {
    if (this.secondFloorEnabled) return;
    this.secondFloorEnabled = true;

    const f2Y = 3.8;
    const extraNodes: { id: string; x: number; y: number; z: number; neighbors: string[] }[] = [
      // Staircase transition nodes (back-right wall)
      { id: 'stair_bot', x: 1.75, y: 0, z: -5.12, neighbors: ['back_c2', 'back_c3', 'stair_mid'] },
      { id: 'stair_mid', x: 4.4, y: f2Y * 0.5, z: -5.12, neighbors: ['stair_bot', 'stair_top'] },
      { id: 'stair_top', x: 7.15, y: f2Y, z: -5.12, neighbors: ['stair_mid', 'f2_back_e'] },

      // Floor 2 back corridor (Z = -2.8, clear south of stairwell balustrade)
      { id: 'f2_back_e', x: 5.5, y: f2Y, z: -2.8, neighbors: ['stair_top', 'f2_back_c', 'f2_lane_e'] },
      { id: 'f2_back_c', x: 1.5, y: f2Y, z: -2.8, neighbors: ['f2_back_e', 'f2_back_w', 'f2_lane_c'] },
      { id: 'f2_back_w', x: -2.3, y: f2Y, z: -2.8, neighbors: ['f2_back_c', 'f2_back_fw', 'f2_lane_w'] },
      { id: 'f2_back_fw', x: -6.0, y: f2Y, z: -2.8, neighbors: ['f2_back_w', 'f2_lane_fw'] },

      // Floor 2 aisle midpoints (Z = +0.6)
      { id: 'f2_lane_e', x: 5.5, y: f2Y, z: 0.6, neighbors: ['f2_back_e', 'f2_front_e'] },
      { id: 'f2_lane_c', x: 1.5, y: f2Y, z: 0.6, neighbors: ['f2_back_c', 'f2_front_c'] },
      { id: 'f2_lane_w', x: -2.3, y: f2Y, z: 0.6, neighbors: ['f2_back_w', 'f2_front_w'] },
      { id: 'f2_lane_fw', x: -6.0, y: f2Y, z: 0.6, neighbors: ['f2_back_fw', 'f2_front_fw'] },

      // Floor 2 front window promenade (Z = +3.9)
      { id: 'f2_front_e', x: 5.5, y: f2Y, z: 3.9, neighbors: ['f2_lane_e', 'f2_front_c'] },
      { id: 'f2_front_c', x: 1.5, y: f2Y, z: 3.9, neighbors: ['f2_front_e', 'f2_lane_c', 'f2_front_w'] },
      { id: 'f2_front_w', x: -2.3, y: f2Y, z: 3.9, neighbors: ['f2_front_c', 'f2_lane_w', 'f2_front_fw'] },
      { id: 'f2_front_fw', x: -6.0, y: f2Y, z: 3.9, neighbors: ['f2_front_w', 'f2_lane_fw'] },
    ];

    for (const item of extraNodes) {
      this.nodes.set(item.id, {
        id: item.id,
        pos: new THREE.Vector3(item.x, item.y, item.z),
        neighbors: item.neighbors,
      });
    }

    // Link ground-floor back corridor nodes to stair bottom
    const backC2 = this.nodes.get('back_c2');
    if (backC2 && !backC2.neighbors.includes('stair_bot')) {
      backC2.neighbors.push('stair_bot');
    }
    const backC3 = this.nodes.get('back_c3');
    if (backC3 && !backC3.neighbors.includes('stair_bot')) {
      backC3.neighbors.push('stair_bot');
    }
  }

  public getSpawnPoint(side: 'left' | 'right'): THREE.Vector3 {
    return this.nodes.get(side === 'left' ? 'ext_left' : 'ext_right')!.pos.clone();
  }

  public getNearestNodeId(pos: THREE.Vector3): string {
    const onSecondFloor = pos.y > 1.85;
    let bestId = onSecondFloor ? 'f2_back_e' : 'front_c2';
    let bestDistSq = Infinity;
    for (const node of this.nodes.values()) {
      const nodeOnSecond = node.pos.y > 1.85;
      if (nodeOnSecond !== onSecondFloor) continue;
      const dx = node.pos.x - pos.x;
      const dz = node.pos.z - pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestId = node.id;
      }
    }
    return bestId;
  }

  /**
   * Computes a collision-free waypoint path from `startPos` to `goalPos` across floors.
   */
  public findPath(startPos: THREE.Vector3, goalPos: THREE.Vector3): THREE.Vector3[] {
    const startNodeId = this.getNearestNodeId(startPos);
    const goalNodeId = this.getNearestNodeId(goalPos);

    // If both are inside the same vertical aisle lane on the same floor, walk directly!
    if (startNodeId === goalNodeId && Math.abs(startPos.y - goalPos.y) < 0.5) {
      return [goalPos.clone()];
    }

    // Dijkstra shortest path over the navigation graph (microseconds)
    const dist = new Map<string, number>();
    const prev = new Map<string, string | null>();
    const unvisited = new Set<string>();

    for (const id of this.nodes.keys()) {
      dist.set(id, Infinity);
      prev.set(id, null);
      unvisited.add(id);
    }
    dist.set(startNodeId, 0);

    while (unvisited.size > 0) {
      let current: string | null = null;
      let currentDist = Infinity;
      for (const id of unvisited) {
        const d = dist.get(id)!;
        if (d < currentDist) {
          currentDist = d;
          current = id;
        }
      }
      if (!current || current === goalNodeId) break;
      unvisited.delete(current);

      const node = this.nodes.get(current)!;
      for (const nbId of node.neighbors) {
        if (!unvisited.has(nbId)) continue;
        const nb = this.nodes.get(nbId)!;
        const alt = currentDist + node.pos.distanceTo(nb.pos);
        if (alt < dist.get(nbId)!) {
          dist.set(nbId, alt);
          prev.set(nbId, current);
        }
      }
    }

    const nodePath: THREE.Vector3[] = [];
    let step: string | null = goalNodeId;
    while (step) {
      nodePath.unshift(this.nodes.get(step)!.pos.clone());
      step = prev.get(step) ?? null;
    }

    // Drop the very first node if already right next to it
    if (nodePath.length > 1 && startPos.distanceTo(nodePath[0]) < 0.7) {
      nodePath.shift();
    }

    nodePath.push(goalPos.clone());
    return nodePath;
  }

  /**
   * Safe departure route from checkout front spot straight out the sliding entrance doors.
   */
  public buildCheckoutExitPath(exitSide: 'left' | 'right'): THREE.Vector3[] {
    return [
      new THREE.Vector3(-4.0, 0, 5.18),
      new THREE.Vector3(0.0, 0, 5.15),
      new THREE.Vector3(0.0, 0, 7.6),
      this.getSpawnPoint(exitSide),
    ];
  }
}
