import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './styles/base.css';
import './styles/tokens.css';
import './styles/discover.css';
import './styles/navigation.css';
import './styles/glass.css';
import './styles/booking.css';
import './styles/manage.css';
import './styles/motion.css';
import './styles/controls.css';
import './styles/auth.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><ErrorBoundary><App/></ErrorBoundary></React.StrictMode>,
);
