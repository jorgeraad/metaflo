import { FC } from 'react';
import React from 'react';
import { useParams } from 'react-router-dom';
import PageLayout from '../components/PageLayout';
import Card from '../components/Card';

type RunDetailsParams = {
    [key: string]: string | undefined;
    workflowId: string;
    runId: string;
};

const RunDetailsPage: FC = () => {
    const { workflowId, runId } = useParams() as RunDetailsParams;

    return (
        <PageLayout
            title={`Run #${runId}`}
            subtitle={`Workflow #${workflowId}`}
        >
            <Card variant="default">
                <div className="run-info-grid">
                    <div className="info-item">
                        <label>Status</label>
                        <span className="status-badge status-completed">Completed</span>
                    </div>
                    <div className="info-item">
                        <label>Duration</label>
                        <span>2m 30s</span>
                    </div>
                    <div className="info-item">
                        <label>Started At</label>
                        <span>2024-03-15 14:30:00</span>
                    </div>
                    <div className="info-item">
                        <label>Completed At</label>
                        <span>2024-03-15 14:32:30</span>
                    </div>
                </div>
            </Card>

            <Card variant="default">
                <h2 className="section-title">Execution Timeline</h2>
                <div className="timeline-events">
                    {/* Timeline will be implemented here */}
                    <p className="empty-state">Loading execution timeline...</p>
                </div>
            </Card>

            <Card variant="default">
                <h2 className="section-title">Task Results</h2>
                <div className="results-list">
                    {/* Task results will be implemented here */}
                    <p className="empty-state">Loading task results...</p>
                </div>
            </Card>
        </PageLayout>
    );
};

export default RunDetailsPage;