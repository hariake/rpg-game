import { useScenes } from '../hooks/useScenes';
import DiceResult from './DiceResult';

export default function ScenePanel() {
  const { currentScene } = useScenes();

  if (!currentScene) return <div className="scene-panel">Loading...</div>;

  return (
    <section className="scene-panel">
      {currentScene.image && (
        <div className="scene-image-container">
          <img src={currentScene.image} alt="Scene" />
        </div>
      )}
      <div className="scene-text" key={currentScene.id}>
        {currentScene.text}
      </div>
      <DiceResult />
    </section>
  );
}
