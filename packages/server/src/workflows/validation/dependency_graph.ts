import { WorkflowConfig, WorkflowConfigNew, ParameterReference } from "../../../../shared/types";

/**
 * General-purpose class for handling dependency graph operations
 * including graph construction, cycle detection, and traversal.
 */
export class DependencyGraph {
  private graph: Map<string, Set<string>>;

  /**
   * Create a dependency graph from an adjacency map
   * @param graph A map where keys are node IDs and values are sets of dependency node IDs
   */
  constructor(graph?: Map<string, Set<string>>) {
    this.graph = graph || new Map();
  }

  /**
   * Add a node to the graph
   * @param nodeId The ID of the node to add
   * @returns The graph instance for chaining
   */
  addNode(nodeId: string): DependencyGraph {
    if (!this.graph.has(nodeId)) {
      this.graph.set(nodeId, new Set());
    }
    return this;
  }

  /**
   * Add a dependency between two nodes
   * @param fromNodeId The dependent node
   * @param toNodeId The dependency node
   * @returns The graph instance for chaining
   */
  addDependency(fromNodeId: string, toNodeId: string): DependencyGraph {
    // Ensure both nodes exist
    this.addNode(fromNodeId);
    this.addNode(toNodeId);

    // Add the dependency
    this.graph.get(fromNodeId)!.add(toNodeId);

    return this;
  }

  /**
   * Get all nodes in the graph
   */
  getNodes(): string[] {
    return Array.from(this.graph.keys());
  }

  /**
   * Get dependencies for a specific node
   */
  getDependencies(nodeId: string): string[] {
    const deps = this.graph.get(nodeId);
    return deps ? Array.from(deps) : [];
  }

  /**
   * Get nodes that have all dependencies satisfied (ready to process)
   * @param remainingNodes Set of nodes that haven't been processed yet
   */
  getReadyNodes(remainingNodes: Set<string>): string[] {
    return Array.from(remainingNodes).filter((nodeId) => {
      const dependencies = this.graph.get(nodeId);
      return (
        dependencies &&
        Array.from(dependencies).every((dep) => !remainingNodes.has(dep))
      );
    });
  }

  /**
   * Find a cycle in a subgraph of the dependency graph
   * This is used to provide detailed error messages when cycles are detected
   */
  findCycle(subgraphNodes?: Set<string>): string[] {
    const nodes = subgraphNodes || new Set(this.graph.keys());

    // Track visited and currently-visiting nodes for DFS
    const visiting = new Set<string>();
    const visited = new Set<string>();

    // Track the path to report the cycle
    const pathStack: string[] = [];

    // Find a cycle starting from any node in the subgraph
    const findCycle = (nodeId: string): string[] => {
      // If we've already fully explored this node, no cycle from here
      if (visited.has(nodeId)) return [];

      // If we're currently visiting this node, we found a cycle!
      if (visiting.has(nodeId)) {
        // Get the cycle path from the current path stack
        const cycleStartIndex = pathStack.lastIndexOf(nodeId);
        return pathStack.slice(cycleStartIndex);
      }

      // Mark as currently visiting and add to path
      visiting.add(nodeId);
      pathStack.push(nodeId);

      // Check all dependencies for cycles
      const dependencies = this.graph.get(nodeId);
      if (dependencies) {
        for (const depId of dependencies) {
          // Only follow edges to nodes in our subgraph
          if (nodes.has(depId)) {
            const cyclePath = findCycle(depId);
            if (cyclePath.length > 0) {
              return cyclePath;
            }
          }
        }
      }

      // No cycles found from this node, backtrack
      visiting.delete(nodeId);
      pathStack.pop();
      visited.add(nodeId);
      return [];
    };

    // Try to find a cycle starting from any node in the subgraph
    for (const nodeId of nodes) {
      const cycle = findCycle(nodeId);
      if (cycle.length > 0) {
        return cycle;
      }
    }

    // No cycle found
    return [];
  }

  /**
   * Factory method to create a dependency graph from a workflow config
   * @param config The workflow configuration
   * @param skipStaticValues Whether to skip static values in dependency calculation
   */
  static fromWorkflowConfig(
    config: WorkflowConfig | WorkflowConfigNew,
    skipStaticValues: boolean = true
  ): DependencyGraph {
    // Check if this is a new workflow config
    if ('args' in config && 'returns' in config && !('inputs' in config)) {
      return this.fromNewWorkflowConfig(config as WorkflowConfigNew);
    }
    
    // Legacy workflow config handling
    const graph = new DependencyGraph();
    const valueProducers = new Map<string, string>();
    const legacyConfig = config as WorkflowConfig;

    // Initialize graph with task IDs
    for (const task of legacyConfig.tasks) {
      graph.addNode(task.id);

      // Map which values each task produces
      task.outputs.forEach((output) => {
        valueProducers.set(output.valueId, task.id);
      });
    }

    // For each task, find its dependencies based on required input values
    for (const task of legacyConfig.tasks) {
      const requiredValues = task.inputs
        .filter(
          (mapping) =>
            !skipStaticValues ||
            !("value" in mapping && mapping.value !== undefined)
        )
        .map((mapping) => mapping.valueId);

      // For each required value, find tasks that produce it
      for (const valueId of requiredValues) {
        const producerTaskId = valueProducers.get(valueId);
        if (producerTaskId && producerTaskId !== task.id) {
          graph.addDependency(task.id, producerTaskId);
        }
      }
    }

    return graph;
  }
  
  /**
   * Factory method to create a dependency graph from a new reference-based workflow config
   * @param config The new workflow configuration
   */
  static fromNewWorkflowConfig(config: WorkflowConfigNew): DependencyGraph {
    const graph = new DependencyGraph();
    
    // Initialize graph with task IDs
    for (const task of config.tasks) {
      graph.addNode(task.id);
    }
    
    // Helper to extract task ID from a reference
    const getTaskIdFromReference = (ref: string): string | null => {
      if (ref.startsWith('tasks.')) {
        const parts = ref.substring(6).split('.');
        if (parts.length === 2) {
          return parts[0];
        }
      }
      return null; // Not a task reference
    };
    
    // For each task, find its dependencies based on references
    for (const task of config.tasks) {
      for (const param of Object.values(task.inputs)) {
        // Check for reference parameters
        if ('type' in param && param.type === 'reference') {
          const reference = (param as ParameterReference).reference;
          const dependencyTaskId = getTaskIdFromReference(reference);
          
          if (dependencyTaskId && dependencyTaskId !== task.id) {
            graph.addDependency(task.id, dependencyTaskId);
          }
        }
      }
    }
    
    return graph;
  }
}
