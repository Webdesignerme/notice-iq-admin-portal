import { firebaseConfig } from "./firebase-config.js";

const $ = (selector) => document.querySelector(selector);
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const departments = [
  "Computer Science",
  "Electrical Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Business & Management",
  "Arts & Sciences",
  "Library",
  "General",
];
const departmentTones = ["purple", "green", "orange", "blue", "pink"];

const authView = $("#auth-view");
const appView = $("#app-view");
const authForm = $("#auth-form");
const authError = $("#auth-error");
const configNotice = $("#config-notice");
const noticeDialog = $("#notice-dialog");
const noticeForm = $("#notice-form");
const noticeGrid = $("#notice-grid");
const loadingState = $("#loading-state");
const emptyState = $("#empty-state");
const toast = $("#toast");
let auth;
let db;
let storage;
let currentUser = null;
let isAdmin = false;
let notices = [];
let activeFilter = "all";
let editingNotice = null;
let unsubscribeNotices = null;
let toastTimer;
let registrationInProgress = false;
let profileLoadUid = null;
let initializeApp;
let createUserWithEmailAndPassword;
let deleteUser;
let getAuth;
let onAuthStateChanged;
let signInWithEmailAndPassword;
let signOut;
let updateProfile;
let addDoc;
let collection;
let deleteDoc;
let doc;
let getDoc;
let getFirestore;
let onSnapshot;
let serverTimestamp;
let updateDoc;
let deleteObject;
let getDownloadURL;
let getStorage;
let ref;
let uploadBytes;
const DEMO_STORAGE_KEY = "notice-iq-demo-state";
const demoMode = !Object.values(firebaseConfig).every(
  (value) => value && !value.startsWith("YOUR_"),
);

const configIsReady = Object.values(firebaseConfig).every(
  (value) => value && !value.startsWith("YOUR_"),
);

$("#copyright-year").textContent = new Date().getFullYear();
$("#today-date").textContent = new Intl.DateTimeFormat("en", {
  weekday: "short",
  month: "short",
  day: "numeric",
}).format(new Date());

if (configIsReady) {
  initializeFirebase();
} else {
  configNotice.classList.remove("hidden");
  currentUser = getDemoSession();
  if (currentUser) openDemoSession(currentUser);
}

async function initializeFirebase() {
  try {
    const [appModule, authModule, firestoreModule, storageModule] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"),
      import("https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js"),
    ]);
    initializeApp = appModule.initializeApp;
    ({ createUserWithEmailAndPassword, deleteUser, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, updateProfile } = authModule);
    ({ addDoc, collection, deleteDoc, doc, getDoc, getFirestore, onSnapshot, serverTimestamp, updateDoc } = firestoreModule);
    ({ deleteObject, getDownloadURL, getStorage, ref, uploadBytes } = storageModule);
    const firebaseApp = initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
    storage = getStorage(firebaseApp);
    onAuthStateChanged(auth, handleAuthChange);
  } catch (error) {
    configNotice.classList.remove("hidden");
    configNotice.innerHTML = "<strong>Firebase unavailable</strong><p>Check your internet connection or verify the Firebase configuration.</p>";
    authError.textContent = "Could not connect to Firebase.";
  }
}

document.querySelectorAll("[data-demo-role]").forEach((button) => {
  button.addEventListener("click", () => {
    const role = button.dataset.demoRole;
    const profile = role === "admin"
      ? { uid: "demo-admin", name: "College Administrator", email: "admin@noticeiq.demo", role: "admin" }
      : { uid: "demo-student", name: "Demo Student", email: "student@noticeiq.demo", role: "student" };
    openDemoSession(profile);
  });
});

$("#auth-switch").addEventListener("click", () => {
  const registering = authForm.dataset.mode !== "register";
  authForm.dataset.mode = registering ? "register" : "login";
  $("#name-field").classList.toggle("hidden", !registering);
  $("#auth-title").textContent = registering ? "Create your account" : "Welcome back";
  $("#auth-subtitle").textContent = registering
    ? "Join your campus community in just a moment."
    : "Sign in to see what's new on campus.";
  $("#auth-submit").innerHTML = registering ? "Create account <span aria-hidden=\"true\">→</span>" : "Sign in <span aria-hidden=\"true\">→</span>";
  $("#auth-switch-copy").textContent = registering ? "Already have an account?" : "New to Notice IQ?";
  $("#auth-switch").textContent = registering ? "Sign in" : "Create an account";
  $("#auth-password").autocomplete = registering ? "new-password" : "current-password";
  authError.textContent = "";
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authError.textContent = "";
  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  const registering = authForm.dataset.mode === "register";
  setButtonBusy($("#auth-submit"), true, registering ? "Creating account..." : "Signing in...");

  try {
    if (demoMode) {
      if (registering) {
        const name = $("#auth-name").value.trim();
        if (!name) throw new Error("Please enter your name.");
      }
      if (password.length < 6) throw new Error("Choose a password with at least 6 characters.");
      openDemoSession({
        uid: `demo-${email.replace(/[^a-z0-9]/gi, "-").toLowerCase()}`,
        name: registering ? $("#auth-name").value.trim() : "Demo Student",
        email,
        role: "student",
      });
      return;
    }
    if (registering) {
      const name = $("#auth-name").value.trim();
      if (!name) throw new Error("Please enter your name.");
      registrationInProgress = true;
      let credential;
      try {
        credential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(credential.user, { displayName: name });
        const userDoc = doc(db, "users", credential.user.uid);
        const { setDoc } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
        await setDoc(userDoc, { name, email, role: "student" });
      } catch (error) {
        if (credential?.user) await deleteUser(credential.user).catch(() => {});
        throw error;
      } finally {
        registrationInProgress = false;
      }
      await handleAuthChange(credential.user);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (error) {
    authError.textContent = readableAuthError(error);
  } finally {
    setButtonBusy($("#auth-submit"), false);
  }
});

$("#sign-out").addEventListener("click", () => {
  if (demoMode) closeDemoSession();
  else signOut(auth).catch((error) => showToast(error.message, true));
});
$("#search-input").addEventListener("input", renderNotices);
$("#department-filter").addEventListener("change", renderNotices);
$("#clear-filters").addEventListener("click", clearFilters);
$("#empty-clear").addEventListener("click", clearFilters);
$("#create-notice").addEventListener("click", () => openNoticeDialog());
$("#dialog-close").addEventListener("click", closeNoticeDialog);
$("#dialog-cancel").addEventListener("click", closeNoticeDialog);
$("#notice-file").addEventListener("change", updateFileLabel);
noticeForm.addEventListener("submit", saveNotice);

document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".nav-link").forEach((item) => item.classList.toggle("active", item === button));
    renderNotices();
  });
});

noticeGrid.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const notice = notices.find((item) => item.id === button.dataset.id);
  if (!notice) return;

  if (button.dataset.action === "edit") openNoticeDialog(notice);
  if (button.dataset.action === "delete") {
    if (!window.confirm(`Delete "${notice.title}"? This cannot be undone.`)) return;
    button.disabled = true;
    try {
      if (demoMode) {
        deleteDemoNotice(notice.id);
        showToast("Notice deleted.");
        return;
      }
      await deleteDoc(doc(db, "notices", notice.id));
      if (notice.storagePath) {
        try {
          await deleteObject(ref(storage, notice.storagePath));
        } catch (error) {
          if (error.code !== "storage/object-not-found") {
            showToast(`Notice deleted, but its PDF could not be removed: ${error.message}`, true);
            return;
          }
        }
      }
      showToast("Notice deleted.");
    } catch (error) {
      showToast(`Could not delete the notice: ${error.message}`, true);
      button.disabled = false;
    }
  }
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    $("#search-input").focus();
  }
});

async function handleAuthChange(user) {
  if (registrationInProgress) return;
  if (user && profileLoadUid === user.uid) return;
  if (user && currentUser?.uid === user.uid && !authView.classList.contains("hidden")) return;
  profileLoadUid = user?.uid || null;
  if (unsubscribeNotices) {
    unsubscribeNotices();
    unsubscribeNotices = null;
  }
  currentUser = user;
  if (!user) {
    isAdmin = false;
    appView.classList.add("hidden");
    authView.classList.remove("hidden");
    return;
  }

  try {
    const profileSnapshot = await getDoc(doc(db, "users", user.uid));
    if (!profileSnapshot.exists()) {
      await signOut(auth);
      authError.textContent = "Your account profile is missing. Please register again or contact your administrator.";
      return;
    }
    const profile = profileSnapshot.data();
    isAdmin = profile.role === "admin";
    $("#user-name").textContent = profile.name || user.displayName || user.email;
    $("#user-role").textContent = isAdmin ? "Administrator" : "Student";
    $("#user-avatar").textContent = (profile.name || user.email || "U").trim().charAt(0).toUpperCase();
    $("#create-notice").classList.toggle("hidden", !isAdmin);
    authView.classList.add("hidden");
    appView.classList.remove("hidden");
    listenForNotices();
  } catch (error) {
    await signOut(auth);
    authError.textContent = `Could not load your account profile: ${error.message}`;
  } finally {
    if (profileLoadUid === user.uid) profileLoadUid = null;
  }
}

function openDemoSession(profile) {
  currentUser = profile;
  isAdmin = profile.role === "admin";
  localStorage.setItem("notice-iq-demo-session", JSON.stringify(profile));
  $("#user-name").textContent = profile.name;
  $("#user-role").textContent = isAdmin ? "Administrator" : "Student";
  $("#user-avatar").textContent = profile.name.trim().charAt(0).toUpperCase();
  $("#create-notice").classList.toggle("hidden", !isAdmin);
  authView.classList.add("hidden");
  appView.classList.remove("hidden");
  notices = getDemoState().notices;
  updateDepartmentOptions();
  updateSummary();
  loadingState.classList.add("hidden");
  renderNotices();
  showToast(isAdmin ? "Demo administrator workspace ready." : "Student demo workspace ready.");
}

function closeDemoSession() {
  localStorage.removeItem("notice-iq-demo-session");
  currentUser = null;
  isAdmin = false;
  appView.classList.add("hidden");
  authView.classList.remove("hidden");
  authError.textContent = "";
}

function getDemoSession() {
  try {
    return JSON.parse(localStorage.getItem("notice-iq-demo-session"));
  } catch {
    return null;
  }
}

function getDemoState() {
  try {
    const saved = JSON.parse(localStorage.getItem(DEMO_STORAGE_KEY));
    if (saved?.notices) return saved;
  } catch {
    // A corrupted demo cache should fall back to fresh seed data.
  }
  return { notices: seedDemoNotices() };
}

function saveDemoState() {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ notices }));
}

function seedDemoNotices() {
  const now = Date.now();
  return [
    {
      id: "demo-1",
      title: "Mid-semester examination timetable",
      description: "The mid-semester examination schedule is now available. Students should check their assigned rooms and report 15 minutes before the examination begins.",
      department: "General",
      important: true,
      expiryDate: "2027-05-30",
      fileName: "Mid-Semester-Timetable.pdf",
      fileUrl: "",
      storagePath: "",
      createdAt: now - 2 * 60 * 60 * 1000,
      createdBy: "demo-admin",
    },
    {
      id: "demo-2",
      title: "Campus placement drive: Infosys",
      description: "Final-year students eligible for the Infosys campus drive must complete their registration and upload their latest resume before Friday.",
      department: "Computer Science",
      important: true,
      expiryDate: "2027-04-20",
      fileName: "",
      fileUrl: "",
      storagePath: "",
      createdAt: now - 26 * 60 * 60 * 1000,
      createdBy: "demo-admin",
    },
    {
      id: "demo-3",
      title: "Robotics workshop registration opens",
      description: "The two-day robotics and embedded systems workshop is open to 40 participants. Registration is available at the Department office.",
      department: "Electrical Engineering",
      important: false,
      expiryDate: "",
      fileName: "",
      fileUrl: "",
      storagePath: "",
      createdAt: now - 3 * 24 * 60 * 60 * 1000,
      createdBy: "demo-admin",
    },
    {
      id: "demo-4",
      title: "Library timing revised",
      description: "The central library will remain open from 8:00 AM to 8:00 PM on weekdays. Weekend timings remain unchanged.",
      department: "Library",
      important: false,
      expiryDate: "",
      fileName: "",
      fileUrl: "",
      storagePath: "",
      createdAt: now - 6 * 24 * 60 * 60 * 1000,
      createdBy: "demo-admin",
    },
  ];
}

function deleteDemoNotice(id) {
  notices = notices.filter((notice) => notice.id !== id);
  saveDemoState();
  updateDepartmentOptions();
  updateSummary();
  renderNotices();
}

function listenForNotices() {
  loadingState.classList.remove("hidden");
  emptyState.classList.add("hidden");
  unsubscribeNotices = onSnapshot(
    collection(db, "notices"),
    (snapshot) => {
      notices = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        .sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
      updateDepartmentOptions();
      updateSummary();
      loadingState.classList.add("hidden");
      renderNotices();
    },
    (error) => {
      loadingState.classList.add("hidden");
      showToast(`Could not load notices: ${error.message}`, true);
    },
  );
}

function updateDepartmentOptions() {
  const select = $("#department-filter");
  const previous = select.value;
  const usedDepartments = [...new Set(notices.map((notice) => notice.department).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  select.replaceChildren(new Option("All departments", "all"));
  usedDepartments.forEach((department) => select.add(new Option(department, department)));
  select.value = usedDepartments.includes(previous) ? previous : "all";
}

function updateSummary() {
  const now = new Date();
  const visible = notices.filter(isNotExpired);
  const weekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  $("#all-count").textContent = visible.length;
  $("#summary-total").textContent = visible.length;
  $("#summary-important").textContent = visible.filter((notice) => notice.important).length;
  $("#summary-week").textContent = visible.filter((notice) => timestampMillis(notice.createdAt) >= weekAgo).length;
}

function renderNotices() {
  if (!currentUser) return;
  const query = $("#search-input").value.trim().toLocaleLowerCase();
  const department = $("#department-filter").value;
  const filtered = notices.filter((notice) => {
    if (!isNotExpired(notice)) return false;
    if (activeFilter === "important" && !notice.important) return false;
    if (department !== "all" && notice.department !== department) return false;
    return !query || `${notice.title || ""} ${notice.description || ""}`.toLocaleLowerCase().includes(query);
  });
  noticeGrid.replaceChildren(...filtered.map(createNoticeCard));
  $("#results-label").textContent = `${filtered.length} ${filtered.length === 1 ? "notice" : "notices"}`;
  const hasFilters = Boolean(query || department !== "all" || activeFilter !== "all");
  $("#clear-filters").classList.toggle("hidden", !hasFilters);
  emptyState.classList.toggle("hidden", filtered.length > 0);
  noticeGrid.classList.toggle("hidden", filtered.length === 0);
}

function createNoticeCard(notice) {
  const card = document.createElement("article");
  card.className = "notice-card";
  const top = document.createElement("div");
  top.className = "card-top";
  const tag = document.createElement("span");
  tag.className = "department-tag";
  tag.dataset.tone = departmentTones[Math.max(0, departments.indexOf(notice.department)) % departmentTones.length];
  tag.textContent = notice.department || "General";
  top.append(tag);
  if (isAdmin) {
    const actions = document.createElement("div");
    actions.className = "card-actions";
    actions.append(actionButton("Edit", "edit", notice.id), actionButton("Delete", "delete", notice.id));
    top.append(actions);
  } else if (notice.important) {
    const important = document.createElement("span");
    important.className = "important-tag";
    important.textContent = "★ Important";
    top.append(important);
  }
  const title = document.createElement("h3");
  title.textContent = notice.title || "Untitled notice";
  const description = document.createElement("p");
  description.className = "notice-description";
  description.textContent = notice.description || "";
  card.append(top, title, description);
  if (notice.fileUrl && notice.fileName) {
    const link = document.createElement("a");
    link.className = "attachment-link";
    link.href = notice.fileUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = `▧ ${notice.fileName}`;
    link.setAttribute("aria-label", `Download ${notice.fileName}`);
    card.append(link);
  }
  const footer = document.createElement("div");
  footer.className = "card-footer";
  const date = document.createElement("span");
  date.textContent = formatDate(notice.createdAt);
  footer.append(date);
  if (notice.expiryDate) {
    const expiry = document.createElement("span");
    expiry.className = "expiry";
    expiry.textContent = `Expires ${formatDate(notice.expiryDate)}`;
    footer.append(expiry);
  }
  card.append(footer);
  return card;
}

function actionButton(label, action, id) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.action = action;
  button.dataset.id = id;
  button.textContent = label;
  return button;
}

function openNoticeDialog(notice = null) {
  editingNotice = notice;
  $("#dialog-title").textContent = notice ? "Edit notice" : "Create a notice";
  $("#notice-save").innerHTML = notice ? "Save changes <span aria-hidden=\"true\">→</span>" : "Publish notice <span aria-hidden=\"true\">→</span>";
  $("#notice-title").value = notice?.title || "";
  $("#notice-description").value = notice?.description || "";
  $("#notice-department").value = notice?.department || "";
  $("#notice-expiry").value = notice?.expiryDate || "";
  $("#notice-important").checked = Boolean(notice?.important);
  $("#notice-file").value = "";
  $("#file-label").textContent = notice?.fileName || "Attach a PDF";
  $("#dialog-error").textContent = "";
  noticeDialog.showModal();
}

function closeNoticeDialog() {
  noticeDialog.close();
  noticeForm.reset();
  editingNotice = null;
}

function updateFileLabel() {
  const file = $("#notice-file").files[0];
  $("#file-label").textContent = file?.name || editingNotice?.fileName || "Attach a PDF";
  $("#dialog-error").textContent = "";
}

async function saveNotice(event) {
  event.preventDefault();
  const errorLabel = $("#dialog-error");
  errorLabel.textContent = "";
  const file = $("#notice-file").files[0];
  if (file && (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf"))) {
    errorLabel.textContent = "Please choose a PDF file.";
    return;
  }
  if (file && file.size > MAX_FILE_SIZE) {
    errorLabel.textContent = "The PDF must be smaller than 10 MB.";
    return;
  }

  const saveButton = $("#notice-save");
  setButtonBusy(saveButton, true, "Saving...");
  let uploadedPath = null;
  let oldFileToDelete = null;
  let noticePersisted = false;
  const wasEditing = Boolean(editingNotice);
  try {
    const title = $("#notice-title").value.trim();
    const description = $("#notice-description").value.trim();
    const department = $("#notice-department").value;
    const expiryDate = $("#notice-expiry").value;
    const important = $("#notice-important").checked;
    if (demoMode) {
      let fileName = editingNotice?.fileName || "";
      let fileUrl = editingNotice?.fileUrl || "";
      if (file) {
        fileName = file.name;
        fileUrl = await readFileAsDataUrl(file);
      }
      await persistNotice({ title, description, department, expiryDate, important, fileName, fileUrl, storagePath: "" });
      noticePersisted = true;
      closeNoticeDialog();
      showToast(wasEditing ? "Notice updated." : "Notice published.");
      return;
    }
    if (file) {
      uploadedPath = `notices/${currentUser.uid}/${crypto.randomUUID()}.pdf`;
      const fileRef = ref(storage, uploadedPath);
      await uploadBytes(fileRef, file, { contentType: "application/pdf" });
      const fileUrl = await getDownloadURL(fileRef);
      if (editingNotice?.storagePath) oldFileToDelete = editingNotice.storagePath;
      await persistNotice({ title, description, department, expiryDate, important, fileName: file.name, fileUrl, storagePath: uploadedPath });
    } else {
      await persistNotice({
        title,
        description,
        department,
        expiryDate,
        important,
        fileName: editingNotice?.fileName || "",
        fileUrl: editingNotice?.fileUrl || "",
        storagePath: editingNotice?.storagePath || "",
      });
    }
    noticePersisted = true;
    if (oldFileToDelete) {
      try {
        await deleteObject(ref(storage, oldFileToDelete));
      } catch (error) {
        showToast(`Notice saved, but the old PDF could not be removed: ${error.message}`, true);
      }
    }
    closeNoticeDialog();
    if (!oldFileToDelete) showToast(wasEditing ? "Notice updated." : "Notice published.");
  } catch (error) {
    if (uploadedPath && !noticePersisted) {
      await deleteObject(ref(storage, uploadedPath)).catch(() => {});
    }
    errorLabel.textContent = `Could not save the notice: ${error.message}`;
  } finally {
    setButtonBusy(saveButton, false);
  }
}

async function persistNotice(fields) {
  if (demoMode) {
    const now = Date.now();
    if (editingNotice) {
      notices = notices.map((notice) => notice.id === editingNotice.id
        ? { ...notice, ...fields, important: fields.important, expiryDate: fields.expiryDate || "", updatedAt: now }
        : notice);
    } else {
      notices = [{
        id: `demo-${crypto.randomUUID()}`,
        ...fields,
        important: fields.important,
        expiryDate: fields.expiryDate || "",
        createdAt: now,
        updatedAt: now,
        createdBy: currentUser.uid,
      }, ...notices];
    }
    saveDemoState();
    updateDepartmentOptions();
    updateSummary();
    renderNotices();
    return;
  }
  const payload = {
    ...fields,
    important: fields.important,
    expiryDate: fields.expiryDate || "",
    updatedAt: serverTimestamp(),
  };
  if (editingNotice) {
    await updateDoc(doc(db, "notices", editingNotice.id), payload);
  } else {
    await addDoc(collection(db, "notices"), {
      ...payload,
      createdBy: currentUser.uid,
      createdAt: serverTimestamp(),
    });
  }
}

function clearFilters() {
  $("#search-input").value = "";
  $("#department-filter").value = "all";
  activeFilter = "all";
  document.querySelectorAll(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.filter === "all"));
  renderNotices();
}

function isNotExpired(notice) {
  return !notice.expiryDate || notice.expiryDate >= new Date().toISOString().slice(0, 10);
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Could not read the selected PDF."));
    reader.readAsDataURL(file);
  });
}

function timestampMillis(timestamp) {
  if (typeof timestamp?.toMillis === "function") return timestamp.toMillis();
  if (typeof timestamp === "number") return timestamp;
  if (typeof timestamp === "string") return Date.parse(timestamp) || 0;
  return 0;
}

function formatDate(value) {
  let date;
  if (value?.toDate) date = value.toDate();
  else if (typeof value === "number") date = new Date(value);
  else if (value) date = new Date(`${value}T00:00:00`);
  else date = new Date();
  if (Number.isNaN(date.getTime())) return "Recently";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function setButtonBusy(button, busy, label) {
  if (busy) {
    button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.textContent = label;
  } else {
    button.disabled = false;
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
    }
  }
}

function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("show");
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3800);
}

function readableAuthError(error) {
  const messages = {
    "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/weak-password": "Choose a password with at least 6 characters.",
    "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
  };
  return messages[error.code] || error.message || "Something went wrong. Please try again.";
}
