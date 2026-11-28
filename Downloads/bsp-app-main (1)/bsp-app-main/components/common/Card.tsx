import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

const Card: React.FC<CardProps> = ({ children, className = '' }) => {
  return (
    <div className={`app-card bg-white rounded-2xl shadow-2xs hover:shadow-xs p-4 sm:p-6 transition-all duration-200 border border-slate-200/90 ${className}`}>
      {children}
    </div>
  );
};

export default Card;