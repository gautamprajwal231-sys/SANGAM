import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { startWave } from './wave.js';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);
startWave();
