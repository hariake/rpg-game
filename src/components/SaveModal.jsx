import { useGame } from '../hooks/useGameState';
import { useSaveLoad } from '../hooks/useSaveLoad';

export default function SaveModal() {
  const { state, dispatch } = useGame();
  const { saveToSlot, loadFromSlot, getSlotInfo } = useSaveLoad();

  if (state.modalOpen !== 'save' && state.modalOpen !== 'load') return null;

  const isSave = state.modalOpen === 'save';

  const handleSlotClick = (slotNum) => {
    if (isSave) {
      saveToSlot(slotNum);
      dispatch({ type: 'SET_MODAL', modal: null });
    } else {
      const info = getSlotInfo(slotNum);
      if (info) {
        loadFromSlot(slotNum);
      }
    }
  };

  return (
    <div className="modal" onClick={() => dispatch({ type: 'SET_MODAL', modal: null })}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <h3>{isSave ? 'Save Game' : 'Load Game'}</h3>
        {[1, 2, 3].map(slotNum => {
          const info = getSlotInfo(slotNum);
          return (
            <div
              key={slotNum}
              className="save-slot"
              onClick={() => handleSlotClick(slotNum)}
            >
              <div className="save-slot-title">Slot {slotNum}</div>
              {info ? (
                <>
                  <div className="save-slot-info">Scene: {info.sceneName} | Level: {info.playerLevel}</div>
                  <div className="save-slot-info">{info.timestamp}</div>
                </>
              ) : (
                <div className="save-slot-info">— Empty —</div>
              )}
            </div>
          );
        })}
        <button
          className="modal-close"
          onClick={() => dispatch({ type: 'SET_MODAL', modal: null })}
        >
          Close
        </button>
      </div>
    </div>
  );
}
