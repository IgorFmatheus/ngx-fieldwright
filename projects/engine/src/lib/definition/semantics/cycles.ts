import { createIssue, type DefinitionIssue, type DefinitionPath } from '../issues';

export type DependencyState = 'visible' | 'required';

/** A node of the dependency graph, such as `contractor.cpf:visible`. */
export type DependencyNode = `${string}:${DependencyState}`;

export interface DependencyEdge {
  readonly to: DependencyNode;
  /** Location of the condition that creates the edge; null for structural edges. */
  readonly source: DefinitionPath | null;
}

/** Directed graph of what each visibility or required state depends on. */
export class DependencyGraph {
  private readonly edges = new Map<DependencyNode, DependencyEdge[]>();
  /** Where to report a cycle when none of its edges comes from a condition. */
  private readonly locations = new Map<DependencyNode, DefinitionPath>();

  addNode(node: DependencyNode, location: DefinitionPath): void {
    if (!this.edges.has(node)) {
      this.edges.set(node, []);
      this.locations.set(node, location);
    }
  }

  addEdge(from: DependencyNode, to: DependencyNode, source: DefinitionPath | null): void {
    const list = this.edges.get(from);
    if (!list) throw new Error(`Unknown node ${from}`);
    if (!list.some((edge) => edge.to === to && edge.source === source)) list.push({ to, source });
  }

  nodes(): readonly DependencyNode[] {
    return [...this.edges.keys()];
  }

  edgesFrom(node: DependencyNode): readonly DependencyEdge[] {
    return this.edges.get(node) ?? [];
  }

  locationOf(node: DependencyNode): DefinitionPath {
    return this.locations.get(node) ?? [];
  }
}

const WHITE = 0;
const GREY = 1;
const BLACK = 2;

interface Frame {
  readonly node: DependencyNode;
  next: number;
  /** The edge used to reach this node from the previous frame. */
  readonly via: DependencyEdge | null;
}

/**
 * Finds cycles with an iterative three-colour depth-first search and reports each distinct
 * cycle once, as `a:visible → b:visible → a:visible`.
 */
export function findCycles(graph: DependencyGraph): DefinitionIssue[] {
  const colour = new Map<DependencyNode, number>();
  const issues: DefinitionIssue[] = [];
  const seen = new Set<string>();

  for (const start of graph.nodes()) {
    if ((colour.get(start) ?? WHITE) !== WHITE) continue;
    const stack: Frame[] = [{ node: start, next: 0, via: null }];
    colour.set(start, GREY);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const edges = graph.edgesFrom(frame.node);
      if (frame.next >= edges.length) {
        colour.set(frame.node, BLACK);
        stack.pop();
        continue;
      }
      const edge = edges[frame.next];
      frame.next += 1;
      const state = colour.get(edge.to) ?? WHITE;

      if (state === WHITE) {
        colour.set(edge.to, GREY);
        stack.push({ node: edge.to, next: 0, via: edge });
      } else if (state === GREY) {
        const from = stack.findIndex((item) => item.node === edge.to);
        const frames = stack.slice(from);
        const nodes = frames.map((item) => item.node);
        const key = [...new Set(nodes)].sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key);

        // Edges of the cycle, in order: those that reached frames after the first, then the closing one.
        const cycleEdges = [...frames.slice(1).map((item) => item.via), edge];
        const located = cycleEdges.find((item) => item?.source)?.source;
        issues.push(
          createIssue(
            'cycle',
            located ?? graph.locationOf(nodes[0]),
            `Conditions depend on each other in a cycle: ${[...nodes, edge.to].join(' → ')}`,
          ),
        );
      }
    }
  }
  return issues;
}
