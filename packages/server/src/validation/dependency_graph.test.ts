import { DependencyGraph } from './dependency_graph';
import { WorkflowConfig } from '../../../shared/types';
// Jest functions are globally available in the test environment, no need to import

describe('DependencyGraph', () => {
    describe('constructor', () => {
        it('creates a graph with empty initial data', () => {
            const graph = new DependencyGraph();
            expect(graph.getNodes()).toEqual([]);
        });

        it('creates a graph with predefined dependencies', () => {
            const initialGraph = new Map<string, Set<string>>();
            initialGraph.set('A', new Set(['B', 'C']));
            initialGraph.set('B', new Set(['D']));
            initialGraph.set('C', new Set([]));
            initialGraph.set('D', new Set([]));

            const graph = new DependencyGraph(initialGraph);
            expect(graph.getNodes()).toEqual(['A', 'B', 'C', 'D']);
            expect(graph.getDependencies('A')).toEqual(['B', 'C']);
            expect(graph.getDependencies('B')).toEqual(['D']);
            expect(graph.getDependencies('C')).toEqual([]);
        });
    });

    describe('node management', () => {
        it('adds nodes to graph', () => {
            const graph = new DependencyGraph();
            graph.addNode('A').addNode('B').addNode('C');
            expect(graph.getNodes()).toEqual(['A', 'B', 'C']);
        });

        it('adds dependencies between nodes', () => {
            const graph = new DependencyGraph();
            graph.addDependency('A', 'B').addDependency('A', 'C').addDependency('B', 'D');
            expect(graph.getNodes()).toEqual(['A', 'B', 'C', 'D']);
            expect(graph.getDependencies('A')).toEqual(['B', 'C']);
            expect(graph.getDependencies('B')).toEqual(['D']);
        });

        it('gets all nodes in graph', () => {
            const graph = new DependencyGraph();
            graph.addNode('A').addNode('B').addNode('C');
            expect(graph.getNodes().sort()).toEqual(['A', 'B', 'C']);
        });

        it('gets dependencies for a specific node', () => {
            const graph = new DependencyGraph();
            graph.addDependency('A', 'B').addDependency('A', 'C');
            expect(graph.getDependencies('A').sort()).toEqual(['B', 'C']);
            expect(graph.getDependencies('B')).toEqual([]);
            expect(graph.getDependencies('D')).toEqual([]);
        });

        it('gets nodes with all dependencies satisfied', () => {
            const graph = new DependencyGraph();
            graph.addDependency('A', 'B').addDependency('A', 'C').addDependency('B', 'C');

            // Only C has no dependencies
            const remainingNodes = new Set(['A', 'B', 'C']);
            expect(graph.getReadyNodes(remainingNodes)).toEqual(['C']);

            // After C is processed, B becomes ready
            remainingNodes.delete('C');
            expect(graph.getReadyNodes(remainingNodes)).toEqual(['B']);

            // After B is processed, A becomes ready
            remainingNodes.delete('B');
            expect(graph.getReadyNodes(remainingNodes)).toEqual(['A']);
        });
    });

    describe('cycle detection', () => {
        it('finds direct cycles', () => {
            const graph = new DependencyGraph();
            graph.addDependency('A', 'B').addDependency('B', 'A');

            const cycle = graph.findCycle();
            expect(cycle).toHaveLength(2);
            expect(cycle).toContain('A');
            expect(cycle).toContain('B');
        });

        it('finds complex cycles', () => {
            const graph = new DependencyGraph();
            graph.addDependency('A', 'B')
                .addDependency('B', 'C')
                .addDependency('C', 'D')
                .addDependency('D', 'A');

            const cycle = graph.findCycle();
            expect(cycle).toHaveLength(4);
            // The cycle could start at any node, so we just check if they're all included
            expect(cycle).toContain('A');
            expect(cycle).toContain('B');
            expect(cycle).toContain('C');
            expect(cycle).toContain('D');
        });

        it('returns empty array for graphs without cycles', () => {
            const graph = new DependencyGraph();
            graph.addDependency('A', 'B')
                .addDependency('A', 'C')
                .addDependency('B', 'D')
                .addDependency('C', 'D');

            expect(graph.findCycle()).toEqual([]);
        });

        it('finds cycles in specified subgraphs', () => {
            const graph = new DependencyGraph();
            graph.addDependency('A', 'B')
                .addDependency('B', 'C')
                .addDependency('C', 'A') // Cycle in A,B,C
                .addDependency('D', 'E')
                .addDependency('E', 'F'); // No cycle in D,E,F

            // Check only the A,B,C subgraph
            const subgraph = new Set(['A', 'B', 'C']);
            const cycle = graph.findCycle(subgraph);
            expect(cycle).toHaveLength(3);
            expect(cycle).toContain('A');
            expect(cycle).toContain('B');
            expect(cycle).toContain('C');

            // Check only the D,E,F subgraph
            const subgraph2 = new Set(['D', 'E', 'F']);
            expect(graph.findCycle(subgraph2)).toEqual([]);
        });
    });

    describe('workflow config integration', () => {
        it('creates graph from workflow with no dependencies', () => {
            const workflow: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [{ valueId: 'input1', parameterName: 'input1', description: '' }],
                outputs: [{ valueId: 'output1', parameterName: 'output1', description: '' }],
                tasks: [
                    {
                        id: 'task1',
                        type: 'LLM',
                        inputs: [{ valueId: 'input1', parameterName: 'param1', description: '' }],
                        outputs: [{ valueId: 'output1', parameterName: 'result', description: '' }]
                    }
                ]
            };

            const graph = DependencyGraph.fromWorkflowConfig(workflow);
            expect(graph.getNodes()).toEqual(['task1']);
            expect(graph.getDependencies('task1')).toEqual([]);
        });

        it('creates graph from workflow with linear dependencies', () => {
            const workflow: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [{ valueId: 'input1', parameterName: 'input1', description: '' }],
                outputs: [{ valueId: 'output3', parameterName: 'output3', description: '' }],
                tasks: [
                    {
                        id: 'task1',
                        type: 'LLM',
                        inputs: [{ valueId: 'input1', parameterName: 'param1', description: '' }],
                        outputs: [{ valueId: 'output1', parameterName: 'result', description: '' }]
                    },
                    {
                        id: 'task2',
                        type: 'LLM',
                        inputs: [{ valueId: 'output1', parameterName: 'param1', description: '' }],
                        outputs: [{ valueId: 'output2', parameterName: 'result', description: '' }]
                    },
                    {
                        id: 'task3',
                        type: 'LLM',
                        inputs: [{ valueId: 'output2', parameterName: 'param1', description: '' }],
                        outputs: [{ valueId: 'output3', parameterName: 'result', description: '' }]
                    }
                ]
            };

            const graph = DependencyGraph.fromWorkflowConfig(workflow);
            expect(graph.getNodes()).toEqual(['task1', 'task2', 'task3']);
            expect(graph.getDependencies('task1')).toEqual([]);
            expect(graph.getDependencies('task2')).toEqual(['task1']);
            expect(graph.getDependencies('task3')).toEqual(['task2']);
        });

        it('creates graph from workflow with branching dependencies', () => {
            const workflow: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [{ valueId: 'input1', parameterName: 'input1', description: '' }],
                outputs: [{ valueId: 'output3', parameterName: 'output3', description: '' }],
                tasks: [
                    {
                        id: 'task1',
                        type: 'LLM',
                        inputs: [{ valueId: 'input1', parameterName: 'param1', description: '' }],
                        outputs: [{ valueId: 'output1', parameterName: 'result', description: '' }]
                    },
                    {
                        id: 'task2',
                        type: 'LLM',
                        inputs: [{ valueId: 'output1', parameterName: 'param1', description: '' }],
                        outputs: [{ valueId: 'output2', parameterName: 'result', description: '' }]
                    },
                    {
                        id: 'task3',
                        type: 'LLM',
                        inputs: [
                            { valueId: 'output1', parameterName: 'param1', description: '' },
                            { valueId: 'output2', parameterName: 'param2', description: '' }
                        ],
                        outputs: [{ valueId: 'output3', parameterName: 'result', description: '' }]
                    }
                ]
            };

            const graph = DependencyGraph.fromWorkflowConfig(workflow);
            expect(graph.getNodes().sort()).toEqual(['task1', 'task2', 'task3']);
            expect(graph.getDependencies('task1')).toEqual([]);
            expect(graph.getDependencies('task2')).toEqual(['task1']);
            expect(graph.getDependencies('task3').sort()).toEqual(['task1', 'task2']);
        });

        it('handles static values with skipStaticValues flag', () => {
            const workflow: WorkflowConfig = {
                id: 'test-workflow',
                inputs: [],
                outputs: [{ valueId: 'output2', parameterName: 'output2', description: '' }],
                tasks: [
                    {
                        id: 'task1',
                        type: 'LLM',
                        inputs: [
                            { valueId: 'static1', parameterName: 'param1', description: '', value: 'Static Value' }
                        ],
                        outputs: [{ valueId: 'output1', parameterName: 'result', description: '' }]
                    },
                    {
                        id: 'task2',
                        type: 'LLM',
                        inputs: [
                            { valueId: 'output1', parameterName: 'param1', description: '' },
                            { valueId: 'static2', parameterName: 'param2', description: '', value: 42 }
                        ],
                        outputs: [{ valueId: 'output2', parameterName: 'result', description: '' }]
                    }
                ]
            };

            // With skipStaticValues=true (default)
            const graph1 = DependencyGraph.fromWorkflowConfig(workflow);
            expect(graph1.getDependencies('task1')).toEqual([]);
            expect(graph1.getDependencies('task2')).toEqual(['task1']);

            // With skipStaticValues=false
            const graph2 = DependencyGraph.fromWorkflowConfig(workflow, false);
            expect(graph2.getDependencies('task1')).toEqual([]);
            expect(graph2.getDependencies('task2')).toEqual(['task1']);
        });
    });
});
