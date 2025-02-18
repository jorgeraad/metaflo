import { FC, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import PageLayout from '../components/PageLayout';
import Button from '../components/Button';
import Card from '../components/Card';
import LoadingState from '../components/LoadingState';
import { TextArea } from '../components/FormControls';
import { GET_WORKFLOW } from '../services/graphql';
import { workflowService } from '../services/workflowService';
import { WorkflowValue, ParameterMapping } from '../../../shared/types';

type RunWorkflowParams = {
    workflowId: string;
};

const RunWorkflowPage: FC = () => {
    const { workflowId } = useParams<RunWorkflowParams>();
    const navigate = useNavigate();
    const [rawInputs, setRawInputs] = useState<Record<string, string>>({});
    const [error, setError] = useState<string | null>(null);
    const [isRunning, setIsRunning] = useState(false);

    const { loading, error: queryError, data } = useQuery(GET_WORKFLOW, {
        variables: { id: workflowId }
    });

    const handleInputChange = (valueId: string, description: string, value: string) => {
        setError(null); // Clear any existing errors
        setRawInputs(prev => ({
            ...prev,
            [valueId]: value
        }));
    };

    const parseInputValues = () => {
        const parsedValues: Record<string, any> = {};

        Object.entries(rawInputs).forEach(([valueId, value]) => {
            try {
                const trimmedValue = value.trim();
                if (trimmedValue.startsWith('{') || trimmedValue.startsWith('[')) {
                    parsedValues[valueId] = JSON.parse(trimmedValue);
                } else {
                    parsedValues[valueId] = trimmedValue;
                }
            } catch (e) {
                parsedValues[valueId] = value;
            }
        });

        return parsedValues;
    };

    const handleSubmit = async () => {
        setError(null);
        setIsRunning(true);
        try {
            const parsedValues = parseInputValues();
            const workflowInputs = workflow.workflowJson.inputs
                .filter((input: ParameterMapping) => parsedValues[input.valueId] !== undefined)
                .map((input: ParameterMapping) => ({
                    metadata: {
                        id: input.valueId,
                        description: input.description
                    },
                    value: {
                        [input.parameterName]: parsedValues[input.valueId]
                    }
                }));

            const runResponse = await workflowService.runWorkflow(workflowId!, workflowInputs);
            navigate(`/workflows/${workflowId}/runs/${runResponse.id}`);
        } catch (err: any) {
            const errorMessage = err.message || 'An unexpected error occurred';

            if (errorMessage.includes('Invalid workflow configuration')) {
                setError(errorMessage);
            } else {
                setError('An error occurred while running the workflow. Please check the workflow run details for more information.');
            }
            console.error('Failed to run workflow:', err);
            setIsRunning(false);
        }
    };

    if (loading) return <LoadingState message="Loading workflow configuration..." />;
    if (queryError) return <div>Error loading workflow</div>;
    if (!data?.workflow) return <div>Workflow not found</div>;

    const { workflow } = data;
    const { inputs = [] } = workflow.workflowJson;

    return (
        <PageLayout
            title={`Run ${workflow.name}`}
            subtitle="Configure and execute workflow"
            actions={
                <Button
                    variant="primary"
                    onClick={handleSubmit}
                    disabled={isRunning}
                >
                    {isRunning ? 'Starting Workflow...' : 'Start Workflow'}
                </Button>
            }
        >
            {isRunning && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-8 flex flex-col items-center space-y-4">
                        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                        <h3 className="text-xl font-semibold text-gray-800">Starting Workflow</h3>
                        <p className="text-gray-600">Please wait while we initialize your workflow...</p>
                    </div>
                </div>
            )}
            <Card variant="default">
                <h2 className="section-title">Input Parameters</h2>
                {error && (
                    <div className="error-message" style={{ color: 'red', marginBottom: '1rem' }}>
                        {error}
                    </div>
                )}
                {inputs.length === 0 ? (
                    <p>This workflow has no input parameters</p>
                ) : (
                    <div className="input-parameters">
                        {inputs.map((input: ParameterMapping) => (
                            <div key={input.valueId} className="parameter-input">
                                <TextArea
                                    label={input.parameterName}
                                    value={rawInputs[input.valueId] || ''}
                                    onChange={(e) => handleInputChange(input.valueId, input.description, e.target.value)}
                                    placeholder="Enter value (JSON format if required)"
                                    rows={4}
                                    disabled={isRunning}
                                />
                                {input.description && (
                                    <span className="parameter-description">
                                        {input.description}
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </PageLayout>
    );
};

export default RunWorkflowPage;