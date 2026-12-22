import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

function migrateReviewLink(){
  if(location.hash.startsWith('#review=')) location.replace('/duyet/'+location.hash);
}
window.addEventListener('hashchange', migrateReviewLink);
if(location.hash.startsWith('#review=')) migrateReviewLink();
else createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
