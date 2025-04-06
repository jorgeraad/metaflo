"use client";

import React, { FC, useEffect, useState, useRef } from 'react';
import './ParticleBackground.css';

interface Particle {
    x: number;
    y: number;
    size: number;
    speedX: number;
    speedY: number;
    opacity: number;
}

const ParticleBackground: FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Set canvas size
        const handleResize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        };
        handleResize();
        window.addEventListener('resize', handleResize);

        // Particle settings - reduced count and more subtle appearance
        const particles: Particle[] = [];
        const particleCount = 40; // Reduced from 50
        const particleBaseSize = 1.5; // Smaller particles
        const connectionDistance = 120; // Shorter connection distance
        const baseOpacity = 0.15; // More subtle opacity

        // Create particles
        for (let i = 0; i < particleCount; i++) {
            particles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: Math.random() * particleBaseSize + 0.5,
                speedX: (Math.random() - 0.5) * 0.3, // Slower movement
                speedY: (Math.random() - 0.5) * 0.3, // Slower movement
                opacity: Math.random() * baseOpacity + 0.05
            });
        }

        // Dot grid pattern
        const drawDotGrid = () => {
            const gridSize = 40; // Space between dots
            const dotSize = 0.8; // Size of grid dots
            const dotOpacity = 0.04; // Very subtle dots
            
            for (let x = 0; x < canvas.width; x += gridSize) {
                for (let y = 0; y < canvas.height; y += gridSize) {
                    ctx.beginPath();
                    ctx.arc(x, y, dotSize, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(255, 255, 255, ${dotOpacity})`;
                    ctx.fill();
                }
            }
        };

        // Animation loop
        const animate = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            // Draw the dot grid
            drawDotGrid();

            // Draw subtle glow in the center
            const gradientRadius = Math.min(canvas.width, canvas.height) * 0.5;
            const gradient = ctx.createRadialGradient(
                canvas.width / 2, canvas.height / 2, 0,
                canvas.width / 2, canvas.height / 2, gradientRadius
            );
            gradient.addColorStop(0, 'rgba(0, 163, 161, 0.03)'); // Very subtle teal glow
            gradient.addColorStop(0.5, 'rgba(110, 86, 207, 0.01)'); // Very subtle purple glow
            gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
            
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Update and draw particles
            particles.forEach((particle, i) => {
                // Move particle
                particle.x += particle.speedX;
                particle.y += particle.speedY;

                // Wrap around edges
                if (particle.x < 0) particle.x = canvas.width;
                if (particle.x > canvas.width) particle.x = 0;
                if (particle.y < 0) particle.y = canvas.height;
                if (particle.y > canvas.height) particle.y = 0;

                // Draw particle
                ctx.beginPath();
                ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 255, 255, ${particle.opacity})`;
                ctx.fill();

                // Connect particles with very subtle lines
                for (let j = i + 1; j < particles.length; j++) {
                    const dx = particles[j].x - particle.x;
                    const dy = particles[j].y - particle.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);

                    if (distance < connectionDistance) {
                        ctx.beginPath();
                        ctx.moveTo(particle.x, particle.y);
                        ctx.lineTo(particles[j].x, particles[j].y);
                        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - distance / connectionDistance) * 0.08})`;
                        ctx.lineWidth = 0.5;
                        ctx.stroke();
                    }
                }
            });

            requestAnimationFrame(animate);
        };

        animate();

        return () => {
            window.removeEventListener('resize', handleResize);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            className="particle-background"
        />
    );
};

export default ParticleBackground;