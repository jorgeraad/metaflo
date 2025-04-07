import React, { useState, useRef } from 'react';
import { FiX, FiSend } from 'react-icons/fi';
import Button from './Button';
import './AiWorkflowAssistant.css';

interface Message {
    id: string;
    type: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

interface AiWorkflowAssistantProps {
    isOpen: boolean;
    onClose: () => void;
}

const AiWorkflowAssistant: React.FC<AiWorkflowAssistantProps> = ({
    isOpen,
    onClose,
}) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [currentMessage, setCurrentMessage] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const handleSendMessage = (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentMessage.trim()) return;

        const userMessage: Message = {
            id: Date.now().toString(),
            type: 'user',
            content: currentMessage,
            timestamp: new Date()
        };

        const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            type: 'assistant',
            content: "I apologize, but the AI workflow generation feature is not implemented yet. Please check back later!",
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMessage, assistantMessage]);
        setCurrentMessage('');
    };

    return (
        <div className={`ai-sidebar ${isOpen ? 'show' : ''}`}>
            <div className="ai-sidebar-header">
                <h3>AI Workflow Assistant</h3>
                <Button
                    variant="ghost"
                    size="small"
                    onClick={onClose}
                    icon={<FiX />}
                >
                    Close
                </Button>
            </div>
            <div className="ai-chat-container">
                <div className="messages-container">
                    {messages.length === 0 ? (
                        <div className="ai-chat-placeholder">
                            <p>Welcome to the AI Workflow Assistant!</p>
                            <p>Describe what you want to build, and I&apos;ll help you create the workflow configuration.</p>
                        </div>
                    ) : (
                        messages.map((message, index) => (
                            <div 
                                key={message.id} 
                                className={`message ${message.type}`}
                                style={{ animationDelay: `${index * 0.1}s` }}
                            >
                                <div className="message-content">
                                    {message.content}
                                </div>
                            </div>
                        ))
                    )}
                    <div ref={messagesEndRef} />
                </div>
                <form onSubmit={handleSendMessage} className="message-input-container">
                    <input
                        type="text"
                        value={currentMessage}
                        onChange={(e) => setCurrentMessage(e.target.value)}
                        placeholder="Type your message here..."
                        className="message-input"
                    />
                    <Button
                        type="submit"
                        variant="primary"
                        size="small"
                        icon={<FiSend />}
                        disabled={!currentMessage.trim()}
                    />
                </form>
            </div>
        </div>
    );
};

export default AiWorkflowAssistant; 