import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  testId?: string;
}

export function GlassCard({ children, className = '', testId }: GlassCardProps) {
  return (
    <motion.section
      data-testid={testId}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={`glass-panel min-w-0 p-4 ${className}`}
    >
      {children}
    </motion.section>
  );
}
