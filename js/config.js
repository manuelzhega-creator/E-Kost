import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://muvwtrvtyepwnmataeqq.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_XJveS7zLOca5EMKWwP_-tw_cW7stl9q";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

/**
 * Mengambil data sesi aktif beserta profil & peran dari tabel `profil`.
 */
export async function getCurrentUserWithRole() {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session) return null;

  const { data: profil, error: profilError } = await supabase
    .from("profil")
    .select("id, nama_lengkap, no_hp, peran")
    .eq("id", session.user.id)
    .single();

  if (profilError || !profil) return null;
  return profil;
}

/**
 * Mengarahkan pengguna dari halaman root (`index.html`) ke dashboard sesuai peran.
 */
export function redirectFromRootByRole(peran) {
  if (peran === "super_admin") {
    window.location.href = "pages/admin.html";
  } else if (peran === "penjaga") {
    window.location.href = "pages/penjaga.html";
  } else {
    window.location.href = "pages/penghuni.html";
  }
}

/**
 * Melindungi halaman di dalam folder `pages/*.html`.
 * Jika belum login -> kembali ke `../index.html`.
 * Jika peran tidak sesuai -> arahkan ke dashboard peran yang tepat.
 */
export async function requireRole(allowedRoles) {
  const user = await getCurrentUserWithRole();

  if (!user) {
    window.location.href = "../index.html";
    return null;
  }

  if (!allowedRoles.includes(user.peran)) {
    if (user.peran === "super_admin") {
      window.location.href = "admin.html";
    } else if (user.peran === "penjaga") {
      window.location.href = "penjaga.html";
    } else {
      window.location.href = "penghuni.html";
    }
    return null;
  }

  return user;
}
