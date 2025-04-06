import React, { useState } from 'react';
import { FiChevronRight, FiChevronDown } from 'react-icons/fi';

export interface TreeNode {
    id: string;
    label: string;
    status: 'running' | 'completed' | 'failed';
    duration?: string;
    children?: TreeNode[];
}

interface TreeViewProps {
    nodes: TreeNode[];
    onNodeSelect: (id: string) => void;
    selectedNodeId?: string;
}

interface TreeNodeProps {
    node: TreeNode;
    onNodeSelect: (id: string) => void;
    selectedNodeId?: string;
    level?: number;
}

const TreeNodeComponent: React.FC<TreeNodeProps> = ({ 
    node, 
    onNodeSelect, 
    selectedNodeId,
    level = 0 
}) => {
    const [isExpanded, setIsExpanded] = useState(true);
    const hasChildren = node.children && node.children.length > 0;

    return (
        <div className="tree-node-wrapper">
            <div 
                className={`tree-node ${selectedNodeId === node.id ? 'selected' : ''}`}
                style={{ paddingLeft: `${level * 20}px` }}
                onClick={() => onNodeSelect(node.id)}
            >
                <div className="tree-node-content">
                    {hasChildren && (
                        <button 
                            className="expand-button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setIsExpanded(!isExpanded);
                            }}
                        >
                            {isExpanded ? <FiChevronDown size={14} /> : <FiChevronRight size={14} />}
                        </button>
                    )}
                    <div className={`status-dot status-${node.status}`} style={{ backgroundColor: `var(--status-${node.status})` }} />
                    <span className="node-duration">{node.duration || '0.00s'}</span>
                    <span className="node-label">{node.label}</span>
                </div>
            </div>
            {hasChildren && isExpanded && node.children && (
                <div className="tree-node-children">
                    {node.children.map((child) => (
                        <TreeNodeComponent
                            key={child.id}
                            node={child}
                            onNodeSelect={onNodeSelect}
                            selectedNodeId={selectedNodeId}
                            level={level + 1}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

const TreeView: React.FC<TreeViewProps> = ({ nodes, onNodeSelect, selectedNodeId }) => {
    return (
        <div className="tree-view">
            {nodes.map((node) => (
                <TreeNodeComponent
                    key={node.id}
                    node={node}
                    onNodeSelect={onNodeSelect}
                    selectedNodeId={selectedNodeId}
                />
            ))}
        </div>
    );
};

export default TreeView; 