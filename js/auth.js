import {
  supabase,
  getCurrentUserWithRole,
  redirectFromRootByRole,
} from "./config.js";

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const loginBtn = document.getElementById("login-btn");
const registerBtn = document.getElementById("register-btn");
const authAlert = document.getElementById("auth-alert");

function showAlert(message, type = "error") {
  if (!authAlert) return;
  authAlert.textContent = message;
  authAlert.className = `alert show alert-${type}`;
}

function clearAlert() {
  if (!authAlert) return;
  authAlert.textContent = "";
  authAlert.className = "alert";
}

// Cek apakah pengguna sudah memiliki sesi aktif saat membuka index.html
async function checkExistingSession() {
  try {
    const existingUser = await getCurrentUserWithRole();
    if (existingUser) {
      redirectFromRootByRole(existingUser.peran);
    }
  } catch (err) {
    console.warn("Pengecekan sesi dilewati:", err.message);
  }
}

checkExistingSession();

// Proses Login (Super Admin, Penjaga, Penghuni)
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();

    loginBtn.disabled = true;
    loginBtn.textContent = "Memproses...";

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      showAlert("Gagal masuk: " + error.message, "error");
      loginBtn.disabled = false;
      loginBtn.textContent = "Masuk ke Dashboard";
      return;
    }

    const profile = await getCurrentUserWithRole();
    if (!profile) {
      showAlert(
        "Akun berhasil masuk, tetapi data profil belum ditemukan di tabel profil.",
        "error",
      );
      loginBtn.disabled = false;
      loginBtn.textContent = "Masuk ke Dashboard";
      return;
    }

    redirectFromRootByRole(profile.peran);
  });
}

// Proses Daftar Akun Khusus Penghuni
if (registerForm) {
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();

    registerBtn.disabled = true;
    registerBtn.textContent = "Mendaftarkan...";

    const nama_lengkap = document.getElementById("reg-nama").value.trim();
    const no_hp = document.getElementById("reg-hp").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { nama_lengkap, no_hp },
      },
    });

    if (error) {
      showAlert("Gagal mendaftar: " + error.message, "error");
      registerBtn.disabled = false;
      registerBtn.textContent = "Daftar Akun Penghuni";
      return;
    }

    // Jika sesi langsung aktif dan no_hp diisi, simpan ke tabel profil
    if (data?.session && data?.user && no_hp) {
      await supabase.from("profil").update({ no_hp }).eq("id", data.user.id);
    }

    registerForm.reset();
    registerBtn.disabled = false;
    registerBtn.textContent = "Daftar Akun Penghuni";
    showAlert(
      "Pendaftaran berhasil! Silakan masuk menggunakan email dan password Anda.",
      "success",
    );
  });
}
