import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  volume: number; // 0 to 1
  isActive: boolean;
}

export const Visualizer: React.FC<VisualizerProps> = ({ volume, isActive }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  
  // Smooth out the volume for visualization
  const smoothedVolume = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animate = () => {
      // Smooth interpolation
      smoothedVolume.current += (volume - smoothedVolume.current) * 0.2;
      
      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;
      
      ctx.clearRect(0, 0, width, height);
      
      if (!isActive && smoothedVolume.current < 0.01) {
         // Draw idle state (small static circle)
         ctx.beginPath();
         ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);
         ctx.fillStyle = '#475569';
         ctx.fill();
         requestRef.current = requestAnimationFrame(animate);
         return;
      }

      // Draw pulsing circles
      const maxRadius = Math.min(width, height) / 2 * 0.8;
      const baseRadius = 20;
      const radius = baseRadius + (smoothedVolume.current * maxRadius);

      // Outer glow
      const gradient = ctx.createRadialGradient(centerX, centerY, baseRadius, centerX, centerY, radius);
      gradient.addColorStop(0, 'rgba(56, 189, 248, 0.8)'); // Light Blue
      gradient.addColorStop(1, 'rgba(56, 189, 248, 0)');

      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
      
      // Inner Core
      ctx.beginPath();
      ctx.arc(centerX, centerY, baseRadius + (smoothedVolume.current * 10), 0, Math.PI * 2);
      ctx.fillStyle = '#0ea5e9'; // Sky 500
      ctx.fill();

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [volume, isActive]);

  return (
    <canvas 
      ref={canvasRef} 
      width={300} 
      height={300} 
      className="w-full h-full max-w-[300px] max-h-[300px]"
    />
  );
};