import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { FgcxApp } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FgcxApp />
  </StrictMode>
);
