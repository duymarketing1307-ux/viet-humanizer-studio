import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

function migrateReviewLink(){
  if(location.hash.startsWith('#review=')) location.replace('/duyet/'+location.hash);
}
// Apply the font stylesheet asynchronously so its host cannot delay the editor.
const fonts = document.querySelector<HTMLLinkElement>('#studio-fonts');
if (fonts) fonts.rel = 'stylesheet';
window.addEventListener('hashchange', migrateReviewLink);
if(location.hash.startsWith('#review=')) migrateReviewLink();
else createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
