/* Campus cloud sync: Supabase Auth + atomic per-user snapshots protected by RLS. */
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
  let lastSessionUserId = null;
  let authRun = 0;

  const status = (value, color) => {
    const el = document.getElementById("cloud-status");
    if (el) { el.textContent = value; el.style.color = color || "#929bad"; }
  };
  const message = value => {
    const el = document.getElementById("account-message");
    if (el) el.textContent = value;
  };
  const showAccount = () => document.getElementById("account-modal")?.classList.add("show");
  const hideAccount = () => document.getElementById("account-modal")?.classList.remove("show");
  const detail = error => (error?.message || String(error)) + (error?.code ? " [" + error.code + "]" : "");

  function setAccountUI(user) {
    const area = document.getElementById("account-area");
    if (!area) return;
    if (user) {
      area.innerHTML = '<span id="cloud-status" style="font-size:10px;color:#c8f169">Connecté</span><span style="font-size:11px;color:#c5ccda"></span><button class="secondary" id="account-logout">Déconnexion</button>';
      area.querySelector("span:nth-child(2)").textContent = user.email || "Mon compte";
      document.getElementById("account-logout").onclick = async () => {
        const { error } = await client.auth.signOut();
        if (error) {
          status("Erreur de déconnexion", "#ff9ec5");
          message(detail(error));
        }
      };
    } else {
      area.innerHTML = '<span id="cloud-status" style="font-size:10px;color:#929bad">Mode local</span><button class="secondary" id="account-open">Connexion</button>';
      document.getElementById("account-open").onclick = showAccount;
    }
  }

  async function rows(table) {
    const { data, error } = await client.from(table).select("*");
    if (error) throw error;
    return data || [];
  }

  const uuid = () => {
    if (crypto?.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  };
  const isUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ""));
  function ensureStableIds() {
    for (const list of [courses, tasks, events, grades]) {
      for (const item of list) if (!isUuid(item.id)) item.id = uuid();
    }
  }
  function persistLocal() {
    localStorage.setItem("campus_tasks", JSON.stringify(tasks));
    localStorage.setItem("campus_events", JSON.stringify(events));
    localStorage.setItem("campus_courses", JSON.stringify(courses));
    localStorage.setItem("campus_grades", JSON.stringify(grades));
  }
  function mergeById(remote, local) {
    const merged = new Map(remote.map(item => [String(item.id), item]));
    for (const item of local) if (!merged.has(String(item.id))) merged.set(String(item.id), item);
    return [...merged.values()];
  }

  async function loadCloud() {
    status("Chargement de tes données…");
    const [remoteCourses, remoteTasks, remoteEvents, remoteGrades] = await Promise.all([
      rows("courses"), rows("tasks"), rows("schedule_sessions"), rows("grades")
    ]);

    const remote = {
      courses: remoteCourses.map(x => ({ id:x.id, name:x.name, info:x.code || "" })),
      tasks: remoteTasks.map(x => ({
        id:x.id, title:x.title,
        priority:x.priority === "high" ? "Urgente" : x.priority === "low" ? "Normale" : "Importante",
        date:x.due_at ? String(x.due_at).slice(0,10) : "", done:!!x.completed
      })),
      events: remoteEvents.map(x => ({
        id:x.id, title:x.title, day:x.weekday-1,
        start:String(x.starts_at).slice(0,5), end:String(x.ends_at).slice(0,5), place:x.location || ""
      })),
      grades: remoteGrades.map(x => ({ id:x.id, name:x.label, value:Number(x.score), weight:Number(x.weight) }))
    };
    const isDemo = localStorage.getItem("campus_demo") === "1";
    const localHasData = !isDemo && courses.length + tasks.length + events.length + grades.length > 0;
    const remoteHasData = remoteCourses.length + remoteTasks.length + remoteEvents.length + remoteGrades.length > 0;

    if (!isDemo) {
      ensureStableIds();
      if (localHasData && remoteHasData) {
        // Keep local-only records instead of silently overwriting them with a partial cloud snapshot.
        courses = mergeById(remote.courses, courses);
        tasks = mergeById(remote.tasks, tasks);
        events = mergeById(remote.events, events);
        grades = mergeById(remote.grades, grades);
      } else if (remoteHasData) {
        courses = remote.courses;
        tasks = remote.tasks;
        events = remote.events;
        grades = remote.grades;
      }
    } else {
      // Never import the public fictional demo into a real account.
      courses = remote.courses;
      tasks = remote.tasks;
      events = remote.events;
      grades = remote.grades;
    }

    localStorage.removeItem("campus_demo");
    const banner = document.getElementById("demo-banner");
    if (banner) banner.style.display = "none";
    persistLocal();
    loaded = true;
    if (typeof render === "function") render();

    if (localHasData && (!remoteHasData || courses.length + tasks.length + events.length + grades.length >
        remoteCourses.length + remoteTasks.length + remoteEvents.length + remoteGrades.length)) {
      await pushCloud();
    } else {
      status("Données synchronisées ✓", "#c8f169");
    }
  }

  function snapshot() {
    ensureStableIds();
    persistLocal();
    return {
      p_courses: courses.map(c => ({ id:c.id, name:c.name, code:c.info || "" })),
      p_tasks: tasks.map(t => ({
        id:t.id, title:t.title,
        priority:t.priority === "Urgente" ? "high" : t.priority === "Normale" ? "low" : "normal",
        due_at:t.date ? new Date(t.date + "T12:00:00").toISOString() : null,
        completed:!!t.done
      })),
      p_sessions: events.map(e => ({
        id:e.id, title:e.title, weekday:Number(e.day)+1,
        starts_at:e.start, ends_at:e.end, location:e.place || ""
      })),
      p_grades: grades.map(g => ({ id:g.id, label:g.name, score:Number(g.value), weight:Number(g.weight) }))
    };
  }

  async function pushCloud() {
    if (!currentUser || !loaded) return;
    if (saving) { pending = true; return; }
    saving = true;
    try {
      const { data, error } = await client.rpc("campus_sync_snapshot", snapshot());
      if (error) throw error;
      status("Synchronisé ✓", "#c8f169");
      message("Tes données sont enregistrées dans ton compte.");
      return data;
    } catch (error) {
      console.error("Campus cloud sync:", error);
      status("Échec de synchronisation", "#ff9ec5");
      message("La sauvegarde cloud a échoué : " + detail(error) + ". Tes données restent dans ce navigateur.");
      throw error;
    } finally {
      saving = false;
      if (pending) {
        pending = false;
        pushCloud().catch(() => {});
      }
    }
  }

  window.campusCloudSave = () => {
    if (!currentUser || !loaded || localStorage.getItem("campus_demo") === "1") return;
    clearTimeout(timer);
    timer = setTimeout(() => pushCloud().catch(() => {}), 700);
    status("Sauvegarde…");
  };

  window.campusCloudExitDemo = async () => {
    if (currentUser) {
      loaded = false;
      try {
        await loadCloud();
      } catch (error) {
        loaded = false;
        status("Erreur de chargement", "#ff9ec5");
        message("Impossible de restaurer les données du compte : " + detail(error));
      }
      return;
    }
    localStorage.removeItem("campus_demo");
    tasks = []; events = []; courses = []; grades = [];
    persistLocal();
    if (typeof render === "function") render();
  };

  async function signIn(event) {
    event.preventDefault();
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    message("Connexion en cours…");
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) message("Erreur de connexion : " + detail(error));
    else message("Connexion réussie. Chargement de tes données…");
  }

  async function signUp() {
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    const display_name = document.getElementById("account-name").value.trim() || "Étudiant";
    if (!email || password.length < 8) {
      message("Saisis un e-mail et un mot de passe d’au moins 8 caractères.");
      return;
    }
    message("Création du compte…");
    const { error } = await client.auth.signUp({
      email, password,
      options: {
        data: { display_name },
        emailRedirectTo: "https://mathieugrvr.github.io/tse-student-hub/"
      }
    });
    message(error ? detail(error) : "Compte créé. Vérifie ta boîte mail pour confirmer ton adresse, puis connecte-toi.");
  }

  document.getElementById("account-open")?.addEventListener("click", showAccount);
  document.getElementById("account-close")?.addEventListener("click", hideAccount);
  document.getElementById("account-signup")?.addEventListener("click", signUp);
  document.getElementById("account-form")?.addEventListener("submit", signIn);

  client.auth.onAuthStateChange((event, session) => {
    const run = ++authRun;
    currentUser = session?.user || null;
    setAccountUI(currentUser);

    if (!currentUser) {
      loaded = false;
      if (lastSessionUserId) {
        clearTimeout(timer);
        tasks = []; events = []; courses = []; grades = [];
        ["campus_tasks","campus_events","campus_courses","campus_grades","campus_demo"].forEach(k => localStorage.removeItem(k));
        if (typeof render === "function") render();
      }
      lastSessionUserId = null;
      status("Mode local");
      return;
    }

    if (lastSessionUserId && lastSessionUserId !== currentUser.id) {
      clearTimeout(timer);
      tasks = []; events = []; courses = []; grades = [];
      ["campus_tasks","campus_events","campus_courses","campus_grades","campus_demo"].forEach(k => localStorage.removeItem(k));
      if (typeof render === "function") render();
      loaded = false;
    }
    if (event === "TOKEN_REFRESHED" && loaded && lastSessionUserId === currentUser.id) return;
    if (loaded && lastSessionUserId === currentUser.id) return;
    lastSessionUserId = currentUser.id;

    setTimeout(async () => {
      if (run !== authRun || !currentUser || currentUser.id !== session.user.id) return;
      loaded = false;
      try {
        await loadCloud();
        if (run === authRun) hideAccount();
      } catch (error) {
        console.error("Campus initial cloud load:", error);
        const reason = detail(error);
        status("Erreur de chargement", "#ff9ec5");
        showAccount();
        message("Impossible de charger tes données : " + reason + ". Vérifie les accès Data API et les politiques RLS.");
      }
    }, 0);
  });
})();
