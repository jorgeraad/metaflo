'use client';

import React from 'react';
import DashboardCard from '../components/DashboardCard';
import './DashboardPage.css';

export default function DashboardPage() {
  return (
    <div className="dashboard-page">
      <div className="page-header">
        <h1>Dashboard</h1>
        <div className="date-filter">
          <select defaultValue="last7days">
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="last7days">Last 7 days</option>
            <option value="last30days">Last 30 days</option>
            <option value="custom">Custom</option>
          </select>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-grid-item">
          <DashboardCard
            title="Active Workflows"
            value="24"
            icon="📈"
            trend={{ value: 12, isPositive: true }}
            variant="primary"
          />
        </div>
        <div className="dashboard-grid-item">
          <DashboardCard
            title="Completed Runs"
            value="186"
            icon="✅"
            trend={{ value: 8, isPositive: true }}
            variant="success"
          />
        </div>
        <div className="dashboard-grid-item">
          <DashboardCard
            title="Failed Runs"
            value="3"
            icon="⚠️"
            trend={{ value: 5, isPositive: false }}
            variant="danger"
          />
        </div>
        <div className="dashboard-grid-item">
          <DashboardCard
            title="API Usage"
            value="87%"
            icon="📊"
            variant="warning"
          />
        </div>
      </div>

      <div className="dashboard-section">
        <h2>Recent Activity</h2>
        <div className="dashboard-table-container">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Workflow</th>
                <th>Status</th>
                <th>Run ID</th>
                <th>Started</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Customer Data Extraction</td>
                <td><span className="status-badge success">Completed</span></td>
                <td>WF-8723</td>
                <td>2 hours ago</td>
                <td>4m 12s</td>
              </tr>
              <tr>
                <td>Social Media Analysis</td>
                <td><span className="status-badge success">Completed</span></td>
                <td>WF-8722</td>
                <td>4 hours ago</td>
                <td>12m 45s</td>
              </tr>
              <tr>
                <td>Email Classification</td>
                <td><span className="status-badge error">Failed</span></td>
                <td>WF-8721</td>
                <td>5 hours ago</td>
                <td>1m 30s</td>
              </tr>
              <tr>
                <td>Document Processing</td>
                <td><span className="status-badge warning">Pending</span></td>
                <td>WF-8720</td>
                <td>8 hours ago</td>
                <td>-</td>
              </tr>
              <tr>
                <td>Data Enrichment Flow</td>
                <td><span className="status-badge success">Completed</span></td>
                <td>WF-8719</td>
                <td>Yesterday</td>
                <td>8m 02s</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
} 