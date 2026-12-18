import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { AcquisitionApp } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AcquisitionApp />
  </StrictMode>
);
