import { useGame } from './hooks/useGameState';
import { useState, useEffect } from 'react';
import TitleScreen from './components/TitleScreen';
import GameScreen from './components/GameScreen';
import CombatScreen from './components/CombatScreen';
import MapScreen from './components/MapScreen';
import Editor from './components/Editor';

export default function App() {
  const { state } = useGame();
  const [isEditor, setIsEditor] = useState(false);

  useEffect(() => {
    const handleHashChange = () => {
      setIsEditor(window.location.hash === '#/editor');
    };
    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  if (isEditor) return <Editor />;
  if (state.screen === 'title') return <TitleScreen />;
  if (state.screen === 'combat') return <CombatScreen />;
  if (state.screen === 'map') return <MapScreen />;
  return <GameScreen />;
}
