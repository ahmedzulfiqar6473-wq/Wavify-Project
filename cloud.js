// Firebase backend. With an empty config the app stays in local-only mode.
window.cloud = (function () {
  if (!firebaseConfig.apiKey || !window.firebase) return null;
  firebase.initializeApp(firebaseConfig);
  const auth = firebase.auth();
  const db = firebase.firestore();
  const ready = new Promise(resolve => {
    const stop = auth.onAuthStateChanged(user => { stop(); resolve(user); });
  });
  const doc = uid => db.collection("users").doc(uid);

  // Copy saved data from Firestore into this browser
  async function pull(user) {
    const snap = await doc(user.uid).get();
    const data = snap.data() || {};
    const email = user.email.toLowerCase();
    if (data.playlists) localStorage.setItem("waviify_playlists_" + email, data.playlists);
    if (data.history) localStorage.setItem("waviify_recent_" + email, data.history);
  }

  return {
    async signup(name, email, password) {
      const { user } = await auth.createUserWithEmailAndPassword(email, password);
      await user.updateProfile({ displayName: name });
      return name;
    },
    async login(email, password) {
      const { user } = await auth.signInWithEmailAndPassword(email, password);
      await pull(user);
      return user.displayName || email;
    },
    async save(key, value) {
      const field = key.startsWith("waviify_playlists_") ? "playlists"
                  : key.startsWith("waviify_recent_") ? "history" : null;
      const user = await ready;
      if (!field || !user) return;
      try { await doc(user.uid).set({ [field]: JSON.stringify(value) }, { merge: true }); }
      catch (e) { console.warn("Cloud save failed:", e); }
    },
    logout: () => auth.signOut(),
  };
})();
