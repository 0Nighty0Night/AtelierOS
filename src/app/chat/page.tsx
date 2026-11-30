} else {
  setStatusState('offline');
  setActivated(false);
  saveActivationDate(null);   // ← czyści localStorage
  saveMentorStatus('offline');
}
