/* Campus cloud sync: Supabase Auth + per-user PostgreSQL rows protected by RLS. */
(() => {
  const client = window.supabase?.createClient(
    window.CAMPUS_SUPABASE_URL,
    window.CAMPUS_SUPABASE_PUBLISHABLE_KEY
  );
  if (!client) {
    console.error("Campus: Supabase client could not be initialized.");
    return;
  }
  let currentUser = null;
  let loaded = false;
  let timer = null;
  let saving = false;
  let pending = false;
  const status = (message, color) => {
    const el = document.getElementById("cloud-status");
    if (el) { el.textContent = message; el.style.color = color || "#929bad"; }
  };
  const message = (value) => {
    const el = document.getElementById("account-message");
    if (el) el.textContent = value;
  };
  const showAccount = () => document.getElementById("account-modal")?.classList.add("show");
  const hideAccount = () => document.getElementById("account-modal")?.classList.remove("show");
  const setAccountUI = (user) => {
    const area = document.getElementById("account-area");
    if (!area) return;
    if (user) {
      area.innerHTML = '<span id="cloud-status" style="font-size:10px;color:#c8f169">Connecté</span><span style="font-size:11px;color:#c5ccda"></span><button class="secondary" id="account-logout">Déconnexion</button>';
      area.querySelector("span:nth-child(2)").textContent = user.email || "Mon compte";
      document.getElementById("account-logout").onclick = async () => {
        const { error } = await client.auth.signOut();
        if (error) status("Erreur de déconnexion", "#ff9ec5");
      };
    } else {
      area.innerHTML = '<span id="cloud-status" style="font-size:10px;color:#929bad">Mode local</span><button class="secondary" id="account-open">Connexion</button>';
      document.getElementById("account-open").onclick = showAccount;
    }
  };
  const rows = async (table) => {
    const { data, error } = await client.from(table).select("*");
    if (error) throw error;
    return data || [];
  };
  async function loadCloud() {
    status("Synchronisation…");
    const [remoteCourses, remoteTasks, remoteEvents, remoteGrades] = await Promise.all([
      rows("courses"), rows("tasks"), rows("schedule_sessions"), rows("grades")
    ]);
    const hasRemote = remoteCourses.length + remoteTasks.length + remoteEvents.length + remoteGrades.length > 0;
    const isDemoDataset = localStorage.getItem("campus_demo") === "1";
    const hasLocal = !isDemoDataset && courses.length + tasks.length + events.length + grades.length > 0;
    if (!hasRemote && hasLocal) {
      loaded = true;
      status("Import de tes données locales…");
      await pushCloud();
      return;
    }
    courses = remoteCourses.map(x => ({ id:x.id, name:x.name, info:x.code || "" }));
    tasks = remoteTasks.map(x => ({
      id:x.id, title:x.title,
      priority:x.priority === "high" ? "Urgente" : x.priority === "low" ? "Normale" : "Importante",
      date:x.due_at ? String(x.due_at).slice(0,10) : "", done:!!x.completed
    }));
    events = remoteEvents.map(x => ({
      id:x.id, title:x.title, day:x.weekday-1,
      start:String(x.starts_at).slice(0,5), end:String(x.ends_at).slice(0,5), place:x.location || ""
    }));
    grades = remoteGrades.map(x => ({ id:x.id, name:x.label, value:Number(x.score), weight:Number(x.weight) }));
    localStorage.removeItem("campus_demo");
    const banner = document.getElementById("demo-banner");
    if (banner) banner.style.display = "none";
    localStorage.setItem("campus_tasks",JSON.stringify(tasks));
    localStorage.setItem("campus_events",JSON.stringify(events));
    localStorage.setItem("campus_courses",JSON.stringify(courses));
    localStorage.setItem("campus_grades",JSON.stringify(grades));
    loaded = true;
    if (typeof render === "function") render();
    status("Données synchronisées", "#c8f169");
  }
  async function replaceRows(table, data) {
    const { error: deleteError } = await client.from(table).delete().gte("created_at", "1970-01-01T00:00:00Z");
    if (deleteError) throw deleteError;
    if (data.length) {
      const { error } = await client.from(table).insert(data);
      if (error) throw error;
    }
  }
  async function pushCloud() {
    if (!currentUser || !loaded) return;
    if (saving) { pending = true; return; }
    saving = true;
    try {
      const user_id = currentUser.id;
      // Replace the user's own rows; RLS prevents access to another account's data.
      await replaceRows("grades", grades.map(g => ({user_id,label:g.name,score:Number(g.value),weight:Number(g.weight)})));
      await replaceRows("tasks", tasks.map(t => ({
        user_id,title:t.title,priority:t.priority==="Urgente"?"high":t.priority==="Normale"?"low":"normal",
        due_at:t.date ? new Date(t.date+"T12:00:00").toISOString() : null,completed:!!t.done
      })));
      await replaceRows("schedule_sessions", events.map(e => ({
        user_id,title:e.title,weekday:Number(e.day)+1,starts_at:e.start,ends_at:e.end,location:e.place || null
      })));
      await replaceRows("courses", courses.map(c => ({user_id,name:c.name,code:c.info || null})));
      status("Synchronisé ✓", "#c8f169");
    } catch (error) {
      console.error("Campus cloud sync:", error);
      status("Erreur de synchronisation", "#ff9ec5");
    } finally {
      saving = false;
      if (pending) { pending = false; pushCloud(); }
    }
  }
  window.campusCloudSave = () => {
    if (!currentUser || !loaded) return;
    clearTimeout(timer);
    timer = setTimeout(pushCloud, 900);
    status("Modifications en attente…");
  };
  async function signIn(event) {
    event.preventDefault();
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    message("Connexion en cours…");
    const { error } = await client.auth.signInWithPassword({email,password});
    message(error ? ("Erreur de connexion : " + error.message) : "Connexion réussie. Chargement de tes données…");
  }
  async function signUp() {
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    const display_name = document.getElementById("account-name").value.trim() || "Étudiant";
    if (!email || password.length < 6) { message("Saisis un e-mail et un mot de passe d’au moins 6 caractères."); return; }
    message("Création du compte…");
    const { error } = await client.auth.signUp({email,password,options:{data:{display_name},emailRedirectTo:"https://mathieugrvr.github.io/tse-student-hub/"}});
    message(error ? error.message : "Compte créé. Si la confirmation par e-mail est activée, ouvre le message reçu pour valider ton compte, puis connecte-toi.");
  }
  document.getElementById("account-open")?.addEventListener("click",showAccount);
  document.getElementById("account-close")?.addEventListener("click",hideAccount);
  document.getElementById("account-signup")?.addEventListener("click",signUp);
  document.getElementById("account-form")?.addEventListener("submit",signIn);
  // Keep the Supabase auth callback synchronous: network work is deferred
  // until after the auth client's internal lock has been released.
  let lastSessionUserId = null;
  let authRun = 0;
  client.auth.onAuthStateChange((_event, session) => {
    const run = ++authRun;
    currentUser = session?.user || null;
    setAccountUI(currentUser);
    if (!currentUser) {
      loaded = false;
      if (lastSessionUserId) {
        tasks = []; events = []; courses = []; grades = [];
        ["campus_tasks","campus_events","campus_courses","campus_grades","campus_demo"].forEach(k => localStorage.removeItem(k));
        if (typeof render === "function") render();
      }
      lastSessionUserId = null;
      status("Mode local");
      return;
    }
    lastSessionUserId = currentUser.id;
    setTimeout(async () => {
      if (run !== authRun || !currentUser || currentUser.id !== session.user.id) return;
      loaded = false;
      try {
        await loadCloud();
        if (run === authRun) hideAccount();
      } catch (error) {
        console.error("Campus initial cloud load:", error);
        const detail = (error?.message || String(error)) + (error?.code ? " [" + error.code + "]" : "");
        status("Erreur : " + detail, "#ff9ec5");
        showAccount();
        message("Échec du chargement Supabase : " + detail + ". Vérifie les tables courses, tasks, schedule_sessions et grades dans le projet connecté.");
      }
    }, 0);
  });
})();
