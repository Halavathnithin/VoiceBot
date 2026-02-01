import React, { useEffect, useRef } from 'react';
import { TranscriptItem } from '../types';

interface TranscriptProps {
  items: TranscriptItem[];
}

export const Transcript: React.FC<TranscriptProps> = ({ items }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [items]);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-500 text-sm italic">
        <p>Transcript will appear here...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-4 p-4">
      {items.map((item) => (
        <div 
          key={item.id} 
          className={`flex ${item.sender === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div 
            className={`
              max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed
              ${item.sender === 'user' 
                ? 'bg-slate-700 text-slate-100 rounded-tr-none' 
                : 'bg-indigo-600 text-white rounded-tl-none'}
              ${!item.isComplete ? 'opacity-80 animate-pulse' : ''}
            `}
          >
            <p>{item.text}</p>
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
};