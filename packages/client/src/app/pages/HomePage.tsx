'use client';

import React from 'react';
import Link from 'next/link';
import ParticleBackground from '../components/ParticleBackground';
import PageLayout from '../components/PageLayout';
import { FiLayers, FiActivity, FiBarChart2, FiCpu } from 'react-icons/fi';
import './HomePage.css';

const HomePage = () => {
    return (
        <PageLayout>
            <div className="home-page">
                <ParticleBackground />
                <div className="hero-section">
                    <div className="hero-content">
                        <div className="gradient-blur"></div>
                        <h1>
                            <div className="logo-container">
                                <span className="logo-text">Metaflo</span>
                                <span className="subtitle">AI Workflow Engine</span>
                            </div>
                        </h1>
                        <p className="hero-description">
                            Build, orchestrate, and monitor AI workflows with unprecedented ease
                        </p>
                        <div className="cta-buttons">
                            <Link href="/workflows" className="primary-cta">Get Started</Link>
                            <button className="secondary-cta">View Demo</button>
                        </div>
                    </div>
                </div>

                <div className="features-section">
                    <div className="features-heading">
                        <h2>Powerful features for AI workflow management</h2>
                    </div>
                    <div className="feature-grid">
                        <div className="feature-card">
                            <div className="feature-icon">
                                <FiLayers />
                            </div>
                            <h3>Visual Flow Builder</h3>
                            <p>Design complex AI workflows with our intuitive drag-and-drop interface</p>
                        </div>
                        <div className="feature-card">
                            <div className="feature-icon">
                                <FiActivity />
                            </div>
                            <h3>Real-time Monitoring</h3>
                            <p>Watch your AI workflows execute with live updates and insights</p>
                        </div>
                        <div className="feature-card">
                            <div className="feature-icon">
                                <FiBarChart2 />
                            </div>
                            <h3>Analytics Dashboard</h3>
                            <p>Deep insights into your workflow performance and execution history</p>
                        </div>
                        <div className="feature-card">
                            <div className="feature-icon">
                                <FiCpu />
                            </div>
                            <h3>Multi-Model Support</h3>
                            <p>Seamlessly integrate with OpenAI, Gemini, and more</p>
                        </div>
                    </div>
                </div>

                <div className="tech-banner">
                    <div className="scroll-container">
                        <div className="tech-stack">
                            <span>TypeScript</span>
                            <span>•</span>
                            <span>React</span>
                            <span>•</span>
                            <span>Node.js</span>
                            <span>•</span>
                            <span>OpenAI</span>
                            <span>•</span>
                            <span>Gemini</span>
                            <span>•</span>
                            <span>Anthropic</span>
                            <span>•</span>
                            <span>REST API</span>
                        </div>
                    </div>
                </div>
            </div>
        </PageLayout>
    );
};

export default HomePage;